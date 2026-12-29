"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { ItemType, RequestDetail } from "@/lib/types";

interface NewRequestModalProps {
  onClose: () => void;
  onCreated: (request: RequestDetail) => void;
}

interface DraftItem {
  section: string;
  title: string;
  instructions: string;
  itemType: ItemType;
  required: boolean;
}

const TEMPLATES: { label: string; title: string; description: string; items: DraftItem[] }[] = [
  {
    label: "GST & Bookkeeping",
    title: "Monthly GST & Bookkeeping Pack",
    description: "Share the documents below so we can close this month's books and file returns on time.",
    items: [
      {
        section: "Bank & Cards",
        title: "Bank statement PDF (full month)",
        instructions: "Official PDF covering opening to closing balance.",
        itemType: "file",
        required: true,
      },
      {
        section: "Invoices",
        title: "Shared folder link for sales invoices",
        instructions: "Google Drive or accounting export folder URL.",
        itemType: "url",
        required: true,
      },
      {
        section: "Confirmations",
        title: "Confirm payroll & payouts are finalized",
        instructions: "Tick once no further changes are pending.",
        itemType: "confirm",
        required: true,
      },
    ],
  },
  {
    label: "Agency Kickoff",
    title: "New Client Kickoff Intake",
    description: "Everything our team needs before starting your sprint.",
    items: [
      {
        section: "Assets",
        title: "Brand logo & guidelines link",
        instructions: "Share Figma, Drive, or Notion link.",
        itemType: "url",
        required: true,
      },
      {
        section: "Goals",
        title: "Primary goal for the next 90 days",
        instructions: "2–3 lines on what success looks like.",
        itemType: "text",
        required: true,
      },
    ],
  },
];

export function NewRequestModal({ onClose, onCreated }: NewRequestModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [firmName, setFirmName] = useState("Northstar Advisory");
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState<DraftItem[]>([
    { section: "Documents", title: "", instructions: "", itemType: "file", required: true },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyTemplate(tpl: (typeof TEMPLATES)[number]) {
    setTitle(tpl.title);
    setDescription(tpl.description);
    setItems(tpl.items.map((x) => ({ ...x })));
  }

  function updateDraftItem(idx: number, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanedItems = items.filter((i) => i.title.trim().length > 0);
    if (!title.trim() || !clientName.trim() || cleanedItems.length === 0) {
      setError("Add a title, client name, and at least one checklist item.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          firmName: firmName.trim() || "Your Team",
          dueDate: dueDate || null,
          status: "sent",
          createdVia: "Web App",
          items: cleanedItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create request.");
        setSaving(false);
        return;
      }
      onCreated(data.request);
    } catch {
      setError("Network error while creating request.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 flex items-start justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">New client request</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Create manually here — or ask Claude to generate one straight from an email or call note via MCP.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Quick fill:</span>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Request title *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q1 Bookkeeping & Tax Onboarding"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Client name *</label>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Ananya Sharma"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Client email</label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="ananya@company.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Your firm name</label>
              <input
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Intro note for client</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Short friendly note explaining what happens next."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Checklist items ({items.length})
              </label>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { section: "Documents", title: "", instructions: "", itemType: "file", required: true },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="grid gap-2 sm:grid-cols-12">
                    <input
                      value={item.title}
                      onChange={(e) => updateDraftItem(idx, { title: e.target.value })}
                      placeholder="What do you need from the client?"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm sm:col-span-6 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      value={item.section}
                      onChange={(e) => updateDraftItem(idx, { section: e.target.value })}
                      placeholder="Section"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-3 focus:border-indigo-500 focus:outline-none"
                    />
                    <select
                      value={item.itemType}
                      onChange={(e) => updateDraftItem(idx, { itemType: e.target.value as ItemType })}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs sm:col-span-2 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="file">File</option>
                      <option value="text">Text</option>
                      <option value="url">URL</option>
                      <option value="confirm">Confirm</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      disabled={items.length === 1}
                      className="flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 sm:col-span-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      value={item.instructions}
                      onChange={(e) => updateDraftItem(idx, { instructions: e.target.value })}
                      placeholder="Plain-English instructions (optional)"
                      className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <label className="inline-flex shrink-0 items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={item.required}
                        onChange={(e) => updateDraftItem(idx, { required: e.target.checked })}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      Required
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Creating..." : "Create Portal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
