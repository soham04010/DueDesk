"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageSquare, X } from "lucide-react";
import type { RequestDetail } from "@/lib/types";
import { buildFollowUpMessage } from "@/lib/reminders";

interface ReminderModalProps {
  request: RequestDetail;
  portalUrl: string;
  onClose: () => void;
}

export function ReminderModal({ request, portalUrl, onClose }: ReminderModalProps) {
  const [channel, setChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [copied, setCopied] = useState(false);

  const msg = buildFollowUpMessage(request, portalUrl, channel);
  const fullText = msg.subject ? `Subject: ${msg.subject}\n\n${msg.body}` : msg.body;

  async function handleCopy() {
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Follow-up reminder</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Auto-built from live missing & flagged items (pure template, zero AI).
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="mb-3 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              onClick={() => setChannel("whatsapp")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                channel === "whatsapp"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              WhatsApp
            </button>
            <button
              onClick={() => setChannel("email")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                channel === "email"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </button>
          </div>

          <textarea
            readOnly
            value={fullText}
            rows={11}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 focus:outline-none"
          />

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy message"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
