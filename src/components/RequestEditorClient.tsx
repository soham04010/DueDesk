"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageSquareText,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import type { ItemType, RequestDetail, RequestItem, RequestStatus } from "@/lib/types";
import { formatRelativeTime, formatShortDate } from "@/lib/url";
import { Navbar } from "./Navbar";
import { ActorBadge, ItemStatusBadge, ItemTypeBadge, RequestStatusBadge } from "./Badges";
import { ReminderModal } from "./ReminderModal";

interface RequestEditorClientProps {
  initialRequest: RequestDetail;
}

export function RequestEditorClient({ initialRequest }: RequestEditorClientProps) {
  const [request, setRequest] = useState<RequestDetail>(initialRequest);
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerDraft, setHeaderDraft] = useState({
    title: initialRequest.title,
    description: initialRequest.description,
    clientName: initialRequest.clientName,
    clientEmail: initialRequest.clientEmail,
    firmName: initialRequest.firmName,
    dueDate: initialRequest.dueDate ?? "",
    status: initialRequest.status,
  });

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemDraft, setItemDraft] = useState({
    section: "",
    title: "",
    instructions: "",
    itemType: "file" as ItemType,
    required: true,
  });

  const [rejectingItemId, setRejectingItemId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [newItem, setNewItem] = useState({
    section: "Additional Items",
    title: "",
    instructions: "",
    itemType: "file" as ItemType,
    required: true,
  });
  const [showAddItem, setShowAddItem] = useState(false);

  const [showReminder, setShowReminder] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const portalUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/p/${request.shareToken}`
      : `/p/${request.shareToken}`;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }

  async function saveHeader(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/requests/${request.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: headerDraft.title.trim(),
        description: headerDraft.description.trim(),
        clientName: headerDraft.clientName.trim(),
        clientEmail: headerDraft.clientEmail.trim(),
        firmName: headerDraft.firmName.trim(),
        dueDate: headerDraft.dueDate || null,
        status: headerDraft.status,
      }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
      setEditingHeader(false);
      flash("Request details saved");
    }
  }

  function startEditItem(item: RequestItem) {
    setEditingItemId(item.id);
    setItemDraft({
      section: item.section,
      title: item.title,
      instructions: item.instructions,
      itemType: item.itemType,
      required: item.required,
    });
  }

  async function saveItemEdit(itemId: string) {
    setBusy(true);
    const res = await fetch(`/api/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(itemDraft),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
      setEditingItemId(null);
      flash("Item updated");
    }
  }

  async function reviewItem(itemId: string, status: "approved" | "rejected" | "pending", feedback?: string) {
    setBusy(true);
    const res = await fetch(`/api/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        ownerFeedback: status === "rejected" ? feedback?.trim() || "Please re-upload a clearer version." : status === "approved" ? feedback ?? null : null,
      }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
      setRejectingItemId(null);
      setRejectReason("");
      flash(
        status === "approved"
          ? "Item approved"
          : status === "rejected"
            ? "Flagged for client update"
            : "Item reset to pending"
      );
    }
  }

  async function handleDeleteItem(item: RequestItem) {
    if (!confirm(`Remove "${item.title}"?`)) return;
    const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
      flash("Item removed");
    }
  }

  async function moveItem(idx: number, direction: -1 | 1) {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= request.items.length) return;
    const ids = request.items.map((i) => i.id);
    const tmp = ids[idx];
    ids[idx] = ids[targetIdx];
    ids[targetIdx] = tmp;

    const res = await fetch(`/api/requests/${request.id}/items`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedItemIds: ids }),
    });
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newItem.title.trim()) return;
    setBusy(true);
    const res = await fetch(`/api/requests/${request.id}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newItem),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setRequest(data.request);
      setNewItem({
        section: newItem.section,
        title: "",
        instructions: "",
        itemType: "file",
        required: true,
      });
      setShowAddItem(false);
      flash("Added new item — live in client portal");
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(portalUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Navbar />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to all portals
          </Link>
          <span className="text-[11px] text-slate-400">ID: {request.id}</span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left main column */}
          <div className="space-y-5 lg:col-span-8">
            {/* Editable request header card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              {!editingHeader ? (
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <RequestStatusBadge status={request.status} isOverdue={request.stats.isOverdue} />
                        <ActorBadge actor={request.createdVia} />
                      </div>
                      <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                        {request.title}
                      </h1>
                    </div>
                    <button
                      onClick={() => {
                        setHeaderDraft({
                          title: request.title,
                          description: request.description,
                          clientName: request.clientName,
                          clientEmail: request.clientEmail,
                          firmName: request.firmName,
                          dueDate: request.dueDate ?? "",
                          status: request.status,
                        });
                        setEditingHeader(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit details
                    </button>
                  </div>

                  {request.description && (
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{request.description}</p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <div>
                      <span className="text-slate-400">Client: </span>
                      <span className="font-medium text-slate-800">{request.clientName}</span>
                      {request.clientEmail && <span className="text-slate-500"> ({request.clientEmail})</span>}
                    </div>
                    <div>
                      <span className="text-slate-400">From: </span>
                      <span className="font-medium text-slate-800">{request.firmName}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Due: </span>
                      <span className="font-medium text-slate-800">{formatShortDate(request.dueDate)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={saveHeader} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">Title</label>
                      <input
                        value={headerDraft.title}
                        onChange={(e) => setHeaderDraft({ ...headerDraft, title: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">Client welcome note</label>
                      <textarea
                        value={headerDraft.description}
                        onChange={(e) => setHeaderDraft({ ...headerDraft, description: e.target.value })}
                        rows={2}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Client name</label>
                      <input
                        value={headerDraft.clientName}
                        onChange={(e) => setHeaderDraft({ ...headerDraft, clientName: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Client email</label>
                      <input
                        value={headerDraft.clientEmail}
                        onChange={(e) => setHeaderDraft({ ...headerDraft, clientEmail: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Your firm name</label>
                      <input
                        value={headerDraft.firmName}
                        onChange={(e) => setHeaderDraft({ ...headerDraft, firmName: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">Due date</label>
                        <input
                          type="date"
                          value={headerDraft.dueDate}
                          onChange={(e) => setHeaderDraft({ ...headerDraft, dueDate: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
                        <select
                          value={headerDraft.status}
                          onChange={(e) => setHeaderDraft({ ...headerDraft, status: e.target.value as RequestStatus })}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="draft">Draft</option>
                          <option value="sent">Waiting on client</option>
                          <option value="in_review">In review</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingHeader(false)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save changes
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Checklist items */}
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Checklist items ({request.items.length})
              </h2>
              <button
                onClick={() => setShowAddItem((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add item
              </button>
            </div>

            {showAddItem && (
              <form onSubmit={handleAddItem} className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                <div className="grid gap-2 sm:grid-cols-12">
                  <input
                    value={newItem.title}
                    onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                    placeholder="New item title (e.g. Signed NDA PDF)"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm sm:col-span-6 focus:border-indigo-500 focus:outline-none"
                    autoFocus
                  />
                  <input
                    value={newItem.section}
                    onChange={(e) => setNewItem({ ...newItem, section: e.target.value })}
                    placeholder="Section"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:col-span-3 focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    value={newItem.itemType}
                    onChange={(e) => setNewItem({ ...newItem, itemType: e.target.value as ItemType })}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs sm:col-span-3 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="file">File upload</option>
                    <option value="text">Text answer</option>
                    <option value="url">Link / URL</option>
                    <option value="confirm">Confirmation</option>
                  </select>
                </div>
                <input
                  value={newItem.instructions}
                  onChange={(e) => setNewItem({ ...newItem, instructions: e.target.value })}
                  placeholder="Instructions so your client knows exactly what to send..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={newItem.required}
                      onChange={(e) => setNewItem({ ...newItem, required: e.target.checked })}
                    />
                    Required item
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddItem(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Add to portal
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {request.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-white p-4 transition ${
                    item.status === "rejected"
                      ? "border-amber-300 bg-amber-50/20"
                      : item.status === "approved"
                        ? "border-emerald-200"
                        : "border-slate-200"
                  }`}
                >
                  {editingItemId === item.id ? (
                    <div className="space-y-2.5">
                      <div className="grid gap-2 sm:grid-cols-12">
                        <input
                          value={itemDraft.title}
                          onChange={(e) => setItemDraft({ ...itemDraft, title: e.target.value })}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium sm:col-span-6 focus:border-indigo-500 focus:outline-none"
                        />
                        <input
                          value={itemDraft.section}
                          onChange={(e) => setItemDraft({ ...itemDraft, section: e.target.value })}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:col-span-3 focus:border-indigo-500 focus:outline-none"
                        />
                        <select
                          value={itemDraft.itemType}
                          onChange={(e) => setItemDraft({ ...itemDraft, itemType: e.target.value as ItemType })}
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs sm:col-span-3 focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="file">File upload</option>
                          <option value="text">Text answer</option>
                          <option value="url">Link / URL</option>
                          <option value="confirm">Confirmation</option>
                        </select>
                      </div>
                      <textarea
                        value={itemDraft.instructions}
                        onChange={(e) => setItemDraft({ ...itemDraft, instructions: e.target.value })}
                        rows={2}
                        placeholder="Instructions for client..."
                        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex items-center justify-between">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={itemDraft.required}
                            onChange={(e) => setItemDraft({ ...itemDraft, required: e.target.checked })}
                          />
                          Required
                        </label>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setEditingItemId(null)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-600 cursor-pointer"
                          >
                            <X className="h-3 w-3" /> Cancel
                          </button>
                          <button
                            onClick={() => saveItemEdit(item.id)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white cursor-pointer"
                          >
                            <Save className="h-3 w-3" /> Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                              {item.section}
                            </span>
                            <ItemStatusBadge status={item.status} />
                            <ItemTypeBadge type={item.itemType} />
                            {!item.required && (
                              <span className="text-[11px] text-slate-400">Optional</span>
                            )}
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                          {item.instructions && (
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.instructions}</p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === request.items.length - 1}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => startEditItem(item)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                            title="Edit item"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title="Delete item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Client submission block */}
                      {(item.clientResponse || item.fileName) && (
                        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            Client submission
                          </div>
                          {item.clientResponse && (
                            <p className="break-words text-slate-800">
                              {item.itemType === "url" && item.clientResponse.startsWith("http") ? (
                                <a
                                  href={item.clientResponse}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                                >
                                  {item.clientResponse}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                item.clientResponse
                              )}
                            </p>
                          )}
                          {item.fileName && (
                            <div className="mt-1.5 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                              <span className="truncate font-medium text-slate-700">
                                📎 {item.fileName}{" "}
                                {item.fileSize ? (
                                  <span className="text-slate-400">
                                    ({Math.round(item.fileSize / 1024)} KB)
                                  </span>
                                ) : null}
                              </span>
                              {item.fileDataUrl && (
                                <a
                                  href={item.fileDataUrl}
                                  download={item.fileName}
                                  className="ml-2 inline-flex shrink-0 items-center gap-1 font-medium text-indigo-600 hover:underline"
                                >
                                  <Download className="h-3 w-3" /> Download
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Existing owner feedback */}
                      {item.ownerFeedback && (
                        <div
                          className={`mt-2.5 rounded-lg px-3 py-2 text-xs ${
                            item.status === "rejected"
                              ? "border border-amber-200 bg-amber-50 text-amber-900"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          <span className="font-semibold">Note to client: </span>
                          {item.ownerFeedback}
                        </div>
                      )}

                      {/* Review controls */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                        {item.status !== "approved" && (
                          <button
                            onClick={() => reviewItem(item.id, "approved")}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        )}
                        {item.status !== "rejected" && (
                          <button
                            onClick={() => {
                              setRejectingItemId(item.id);
                              setRejectReason(item.ownerFeedback ?? "");
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Request fix
                          </button>
                        )}
                        {item.status !== "pending" && (
                          <button
                            onClick={() => reviewItem(item.id, "pending")}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reset
                          </button>
                        )}
                      </div>

                      {rejectingItemId === item.id && (
                        <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:flex-row">
                          <input
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Tell client what to fix (e.g. 'Missing page 2 of bank statement')"
                            className="flex-1 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                            autoFocus
                          />
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => setRejectingItemId(null)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => reviewItem(item.id, "rejected", rejectReason)}
                              disabled={busy}
                              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 cursor-pointer"
                            >
                              Send feedback
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right sidebar */}
          <div className="space-y-4 lg:col-span-4">
            {/* Share Client Portal Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Share client portal</h3>
              <p className="mt-1 text-xs text-slate-500">
                Your client opens this private link with no login required. Changes sync immediately.
              </p>

              <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                <span className="truncate font-mono text-[11px] text-slate-700">
                  /p/{request.shareToken}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  onClick={copyLink}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedLink ? "Copied!" : "Copy link"}
                </button>
                <Link
                  href={`/p/${request.shareToken}`}
                  target="_blank"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open portal
                </Link>
              </div>

              <button
                onClick={() => setShowReminder(true)}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                Copy WhatsApp / Email reminder
              </button>
            </div>

            {/* Progress Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Progress</h3>
                <span className="text-sm font-semibold tabular-nums text-indigo-600">
                  {request.stats.progressPercent}%
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="flex h-full">
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{
                      width: `${request.stats.total ? (request.stats.approved / request.stats.total) * 100 : 0}%`,
                    }}
                  />
                  <div
                    className="bg-indigo-500 transition-all"
                    style={{
                      width: `${request.stats.total ? (request.stats.submitted / request.stats.total) * 100 : 0}%`,
                    }}
                  />
                  <div
                    className="bg-amber-400 transition-all"
                    style={{
                      width: `${request.stats.total ? (request.stats.rejected / request.stats.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-emerald-50 px-2.5 py-2 text-emerald-800">
                  <div className="font-semibold tabular-nums">{request.stats.approved}</div>
                  <div className="text-[11px] opacity-80">Approved</div>
                </div>
                <div className="rounded-lg bg-indigo-50 px-2.5 py-2 text-indigo-800">
                  <div className="font-semibold tabular-nums">{request.stats.submitted}</div>
                  <div className="text-[11px] opacity-80">Submitted</div>
                </div>
                <div className="rounded-lg bg-amber-50 px-2.5 py-2 text-amber-800">
                  <div className="font-semibold tabular-nums">{request.stats.rejected}</div>
                  <div className="text-[11px] opacity-80">Needs fix</div>
                </div>
                <div className="rounded-lg bg-slate-100 px-2.5 py-2 text-slate-700">
                  <div className="font-semibold tabular-nums">{request.stats.pending}</div>
                  <div className="text-[11px] opacity-80">Pending</div>
                </div>
              </div>
            </div>

            {/* Activity Log */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Activity log</h3>
              <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                {request.activity.map((log) => (
                  <div key={log.id} className="border-l-2 border-slate-200 pl-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ActorBadge actor={log.actor} />
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-800">{log.action}</p>
                    <p className="text-[11px] leading-relaxed text-slate-500">{log.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {showReminder && (
        <ReminderModal
          request={request}
          portalUrl={portalUrl}
          onClose={() => setShowReminder(false)}
        />
      )}
    </div>
  );
}
