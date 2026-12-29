import type { RequestDetail } from "./types";
import { formatShortDate } from "./url";

export function buildFollowUpMessage(
  request: RequestDetail,
  portalUrl: string,
  channel: "whatsapp" | "email"
): { subject?: string; body: string } {
  const rejected = request.items.filter((i) => i.status === "rejected");
  const pending = request.items.filter((i) => i.status === "pending");
  const firstName = request.clientName.split(" ")[0] || request.clientName;
  const dueText = request.dueDate ? ` by *${formatShortDate(request.dueDate)}*` : "";
  const duePlain = request.dueDate ? ` by ${formatShortDate(request.dueDate)}` : "";

  if (rejected.length === 0 && pending.length === 0) {
    const body =
      channel === "whatsapp"
        ? `Hi ${firstName}, thanks! We've received everything for *${request.title}*. You can view the status anytime here:\n${portalUrl}`
        : `Hi ${firstName},\n\nThank you — we have received all requested items for ${request.title}. We'll follow up shortly once our final review is complete.\n\nPortal link: ${portalUrl}\n\nBest regards,\n${request.firmName}`;
    return channel === "email" ? { subject: `All items received: ${request.title}`, body } : { body };
  }

  if (channel === "whatsapp") {
    const lines: string[] = [];
    lines.push(`Hi ${firstName}, quick reminder for *${request.title}*${dueText} (${request.stats.completedCount}/${request.items.length} done).`);
    lines.push("");

    if (rejected.length > 0) {
      lines.push("*Needs update:*");
      for (const item of rejected) {
        const reason = item.ownerFeedback ? ` — ${item.ownerFeedback}` : "";
        lines.push(`• ${item.title}${reason}`);
      }
      lines.push("");
    }

    if (pending.length > 0) {
      lines.push("*Still pending:*");
      for (const item of pending) {
        lines.push(`• ${item.title}${item.required ? "" : " (optional)"}`);
      }
      lines.push("");
    }

    lines.push(`Upload directly here (no login needed):\n${portalUrl}`);
    lines.push("");
    lines.push(`Thanks — ${request.firmName}`);
    return { body: lines.join("\n") };
  }

  const lines: string[] = [];
  lines.push(`Hi ${firstName},`);
  lines.push("");
  lines.push(
    `Quick follow-up on "${request.title}"${duePlain}. So far we have ${request.stats.completedCount} of ${request.items.length} items submitted.`
  );
  lines.push("");

  if (rejected.length > 0) {
    lines.push("Items that need a quick update:");
    for (const item of rejected) {
      const reason = item.ownerFeedback ? ` (Note: ${item.ownerFeedback})` : "";
      lines.push(`  - ${item.title}${reason}`);
    }
    lines.push("");
  }

  if (pending.length > 0) {
    lines.push("Remaining items needed:");
    for (const item of pending) {
      lines.push(`  - ${item.title}${item.required ? "" : " (optional)"}`);
    }
    lines.push("");
  }

  lines.push("You can upload or fill these directly using your private link (no login required):");
  lines.push(portalUrl);
  lines.push("");
  lines.push(`Thanks,\n${request.firmName}`);

  return {
    subject: `Reminder: ${pending.length + rejected.length} item(s) pending for ${request.title}`,
    body: lines.join("\n"),
  };
}
