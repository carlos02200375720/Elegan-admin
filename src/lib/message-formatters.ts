import type { MessageItem } from "@/lib/admin-api";

export function isFromAdmin(msg: MessageItem): boolean {
  if (typeof msg.fromAdmin === "boolean") return msg.fromAdmin;
  if (typeof msg.isAdmin === "boolean") return msg.isAdmin;
  const role = String(msg.senderRole ?? msg.sender ?? "").toLowerCase();
  return role === "admin" || role === "administrador" || role === "staff" || role === "support";
}

export function formatTime(raw?: string): string {
  if (!raw) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString("es-DO", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function sortMessagesChronologically(messages: MessageItem[]): MessageItem[] {
  return [...messages].sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : Number.NaN;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : Number.NaN;
    if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
      return aTime - bTime;
    }
    const byDate = String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    return byDate || String(a.id || "").localeCompare(String(b.id || ""));
  });
}
