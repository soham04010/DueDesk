import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileText,
  Link2,
  Paperclip,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import type { ActorType, ItemStatus, ItemType, RequestStatus } from "@/lib/types";

export function RequestStatusBadge({
  status,
  isOverdue,
}: {
  status: RequestStatus;
  isOverdue?: boolean;
}) {
  if (isOverdue && status !== "completed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
        <AlertCircle className="h-3 w-3" />
        Overdue
      </span>
    );
  }
  const styles: Record<RequestStatus, { cls: string; label: string }> = {
    draft: { cls: "border-slate-200 bg-slate-100 text-slate-600", label: "Draft" },
    sent: { cls: "border-sky-200 bg-sky-50 text-sky-700", label: "Waiting on client" },
    in_review: { cls: "border-amber-200 bg-amber-50 text-amber-700", label: "In review" },
    completed: { cls: "border-emerald-200 bg-emerald-50 text-emerald-700", label: "Completed" },
  };
  const cfg = styles[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  const map: Record<ItemStatus, { cls: string; label: string; icon: React.ReactNode }> = {
    pending: {
      cls: "border-slate-200 bg-slate-50 text-slate-600",
      label: "Pending",
      icon: <Clock className="h-3 w-3" />,
    },
    submitted: {
      cls: "border-indigo-200 bg-indigo-50 text-indigo-700",
      label: "Submitted",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    approved: {
      cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
      label: "Approved",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    rejected: {
      cls: "border-amber-300 bg-amber-50 text-amber-800",
      label: "Needs fix",
      icon: <AlertCircle className="h-3 w-3" />,
    },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${cfg.cls}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

export function ItemTypeBadge({ type }: { type: ItemType }) {
  const map: Record<ItemType, { label: string; icon: React.ReactNode }> = {
    file: { label: "File upload", icon: <Paperclip className="h-3 w-3" /> },
    text: { label: "Text answer", icon: <FileText className="h-3 w-3" /> },
    url: { label: "Link / URL", icon: <Link2 className="h-3 w-3" /> },
    confirm: { label: "Confirmation", icon: <CheckSquare className="h-3 w-3" /> },
  };
  const cfg = map[type];
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

export function ActorBadge({ actor }: { actor: ActorType | "Claude MCP" | "Web App" | "Seed" }) {
  if (actor === "Claude MCP") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700">
        <Sparkles className="h-2.5 w-2.5" />
        Claude MCP
      </span>
    );
  }
  if (actor === "Client") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
        <Users className="h-2.5 w-2.5" />
        Client
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
      <User className="h-2.5 w-2.5" />
      {actor}
    </span>
  );
}
