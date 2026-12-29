export type RequestStatus = "draft" | "sent" | "in_review" | "completed";

export type ItemType = "file" | "text" | "url" | "confirm";

export type ItemStatus = "pending" | "submitted" | "approved" | "rejected";

export type ActorType = "Claude MCP" | "Owner" | "Client" | "System";

export interface RequestItem {
  id: string;
  requestId: string;
  section: string;
  title: string;
  instructions: string;
  itemType: ItemType;
  required: boolean;
  status: ItemStatus;
  clientResponse: string | null;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number | null;
  fileDataUrl: string | null;
  ownerFeedback: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  requestId: string;
  actor: ActorType;
  action: string;
  detail: string;
  createdAt: string;
}

export interface CollectionRequest {
  id: string;
  shareToken: string;
  title: string;
  description: string;
  clientName: string;
  clientEmail: string;
  firmName: string;
  dueDate: string | null;
  status: RequestStatus;
  createdVia: "Claude MCP" | "Web App" | "Seed";
  createdAt: string;
  updatedAt: string;
}

export interface RequestSummary extends CollectionRequest {
  stats: RequestStats;
}

export interface RequestDetail extends CollectionRequest {
  items: RequestItem[];
  activity: ActivityLog[];
  stats: RequestStats;
}

export interface RequestStats {
  total: number;
  required: number;
  pending: number;
  submitted: number;
  approved: number;
  rejected: number;
  completedCount: number; // submitted + approved
  progressPercent: number; // based on approved + submitted weight or completedCount/total
  approvalPercent: number; // approved / total
  isOverdue: boolean;
}

export function computeStats(
  items: Pick<RequestItem, "status" | "required">[],
  dueDate: string | null,
  status: RequestStatus
): RequestStats {
  const total = items.length;
  const required = items.filter((i) => i.required).length;
  const pending = items.filter((i) => i.status === "pending").length;
  const submitted = items.filter((i) => i.status === "submitted").length;
  const approved = items.filter((i) => i.status === "approved").length;
  const rejected = items.filter((i) => i.status === "rejected").length;
  const completedCount = submitted + approved;
  const progressPercent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const approvalPercent = total > 0 ? Math.round((approved / total) * 100) : 0;

  let isOverdue = false;
  if (dueDate && status !== "completed" && approved < total) {
    const due = new Date(`${dueDate}T23:59:59`);
    if (!Number.isNaN(due.getTime()) && due.getTime() < Date.now()) {
      isOverdue = true;
    }
  }

  return {
    total,
    required,
    pending,
    submitted,
    approved,
    rejected,
    completedCount,
    progressPercent,
    approvalPercent,
    isOverdue,
  };
}
