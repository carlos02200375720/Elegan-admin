import { adminFetch, AdminApiError, unwrapItems } from "./admin-api-core";
import type { MessageItem, MessageThread } from "./admin-api-core";
import { normalizeMessageThreads } from "./admin-api-message-normalize";

export type MessageConversationsPage = {
  threads: MessageThread[];
  nextCursor?: string;
  hasMore: boolean;
};

export async function listMessageConversationsPage(
  token: string,
  cursor?: string,
  onUnauthorized?: () => void
): Promise<MessageConversationsPage> {
  const params = new URLSearchParams({ limit: "100" });
  if (cursor) params.set("cursor", cursor);
  const data = await adminFetch<unknown>(`/api/admin/messages?${params.toString()}`, {
    token,
    onUnauthorized,
  });
  const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
  return {
    threads: normalizeMessageThreads(data),
    nextCursor: typeof record.nextCursor === "string" ? record.nextCursor : undefined,
    hasMore: record.hasMore === true,
  };
}

export type MessageHistoryPage = {
  messages: MessageItem[];
  userName?: string;
  userEmail?: string;
  hasResolvedName?: boolean;
  nextCursor?: string;
  hasMore: boolean;
};

export async function listMessageHistoryPage(
  token: string,
  userId: string,
  cursor?: string,
  onUnauthorized?: () => void
): Promise<MessageHistoryPage> {
  const params = new URLSearchParams({ limit: "100", user_id: userId });
  if (cursor) params.set("cursor", cursor);
  const data = await adminFetch<unknown>(`/api/admin/messages?${params.toString()}`, {
    token,
    onUnauthorized,
  });
  const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
  const thread = normalizeMessageThreads(data).find((item) => item.userId === userId);
  return {
    messages: thread?.messages ?? [],
    userName: thread?.userName,
    userEmail: thread?.userEmail,
    hasResolvedName: thread?.hasResolvedName,
    nextCursor: typeof record.nextCursor === "string" ? record.nextCursor : undefined,
    hasMore: record.hasMore === true,
  };
}

export async function listMessages(
  token: string,
  userId?: string,
  onUnauthorized?: () => void
): Promise<MessageThread[]> {
  if (!userId) {
    const page = await listMessageConversationsPage(token, undefined, onUnauthorized);
    return page.threads;
  }

  const collected: Record<string, unknown>[] = [];
  let cursor: string | undefined;
  let pages = 0;
  do {
    const params = new URLSearchParams({ limit: "100", user_id: userId });
    if (cursor) params.set("cursor", cursor);
    const data = await adminFetch<unknown>(`/api/admin/messages?${params.toString()}`, {
      token,
      onUnauthorized,
    });
    collected.push(...unwrapItems<Record<string, unknown>>(data, ["messages"]));
    const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
    cursor = typeof record.nextCursor === "string" ? record.nextCursor : undefined;
    pages += 1;
    if (record.hasMore !== true) break;
    if (!cursor || pages >= 100) {
      throw new AdminApiError("No se pudo completar la carga paginada del historial.", 502);
    }
  } while (true);
  return normalizeMessageThreads({ items: collected });
}

export async function replyToClientMessage(
  userId: string,
  text: string,
  token: string,
  onUnauthorized?: () => void,
  attachment?: { mediaUrl: string; mediaType: "image" | "video" },
  clientMessageId: string = crypto.randomUUID()
): Promise<unknown> {
  const payload: Record<string, string> = { text, clientMessageId };
  if (attachment) {
    payload.mediaUrl = attachment.mediaUrl;
    payload.mediaType = attachment.mediaType;
  }
  return adminFetch<unknown>(`/api/admin/messages/${encodeURIComponent(userId)}`, {
    method: "POST",
    token,
    onUnauthorized,
    body: JSON.stringify(payload),
  });
}

