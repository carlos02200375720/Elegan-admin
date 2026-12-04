import { unwrapItems } from "./admin-api-core";
import type { MessageItem, MessageThread } from "./admin-api-core";
import { isMessageFromAdminRaw, extractNameFromObject, extractEmailFromObject, extractClientNameFromAdminMessage, extractClientEmailFromAdminMessage, buildTopLevelUserLookup, cleanResolvedName } from "./admin-api-message-helpers";

export function normalizeMessageThreads(raw: unknown): MessageThread[] {
  const rawList = unwrapItems<Record<string, unknown>>(raw, ["messages", "conversations", "threads"]);
  const userLookup = buildTopLevelUserLookup(raw);
  const map = new Map<string, MessageThread>();
  const hasRealName = new Set<string>();

  for (const entry of rawList) {
    // Caso A: el backend devuelve hilos/conversaciones con array interno de mensajes
    if (Array.isArray(entry.messages)) {
      const uid = String(entry.userId ?? entry.user_id ?? entry.id ?? "");
      if (!uid) continue;
      const rawMsgs = entry.messages as Record<string, unknown>[];
      const msgs = rawMsgs.map((m) => ({
        ...m,
        text: String(m.text ?? m.message ?? m.content ?? ""),
        createdAt:
          typeof m.createdAt === "string"
            ? m.createdAt
            : typeof m.timestamp === "string"
              ? m.timestamp
              : typeof m.created_at === "string"
                ? m.created_at
                : undefined,
      })) as MessageItem[];
      const last = msgs[msgs.length - 1];

      const lookupEntry = userLookup.get(uid);
      let resolvedName =
        cleanResolvedName(extractNameFromObject(entry), uid) ||
        cleanResolvedName(lookupEntry?.name ?? "", uid);
      let resolvedEmail = extractEmailFromObject(entry) || lookupEntry?.email || "";

      if (!resolvedName || !resolvedEmail) {
        for (const msg of rawMsgs) {
          if (isMessageFromAdminRaw(msg)) {
            if (!resolvedName) resolvedName = cleanResolvedName(extractClientNameFromAdminMessage(msg), uid);
            if (!resolvedEmail) resolvedEmail = extractClientEmailFromAdminMessage(msg);
          } else {
            if (!resolvedName) resolvedName = cleanResolvedName(extractNameFromObject(msg), uid);
            if (!resolvedEmail) resolvedEmail = extractEmailFromObject(msg);
          }
          if (resolvedName && resolvedEmail) break;
        }
      }

      if (resolvedName) hasRealName.add(uid);

      map.set(uid, {
        userId: uid,
        userName: resolvedName || resolvedEmail || `Cliente ${uid.slice(0, 8)}`,
        userEmail: resolvedEmail || undefined,
        hasResolvedName: Boolean(resolvedName),
        lastText: String(entry.lastMessage ?? entry.last_message ?? last?.text ?? ""),
        lastAt:
          typeof entry.updatedAt === "string"
            ? entry.updatedAt
            : typeof entry.updated_at === "string"
              ? entry.updated_at
              : last?.createdAt,
        messages: msgs,
      });
      continue;
    }

    // Caso B: el backend devuelve mensajes individuales planos
    const uid = String(entry.userId ?? entry.user_id ?? entry.clientId ?? entry.client_id ?? entry.customerId ?? entry.customer_id ?? "");
    if (!uid) continue;
    const item: MessageItem = {
      ...entry,
      userId: uid,
      text: String(entry.text ?? entry.message ?? entry.content ?? ""),
      createdAt:
        typeof entry.createdAt === "string"
          ? entry.createdAt
          : typeof entry.timestamp === "string"
            ? entry.timestamp
            : typeof entry.created_at === "string"
              ? entry.created_at
              : undefined,
    };

    const fromAdmin = isMessageFromAdminRaw(entry);
    const lookupEntry = userLookup.get(uid);
    const entryName =
      cleanResolvedName(
        fromAdmin ? extractClientNameFromAdminMessage(entry) : extractNameFromObject(entry),
        uid
      ) || cleanResolvedName(lookupEntry?.name ?? "", uid);
    const entryEmail =
      (fromAdmin ? extractClientEmailFromAdminMessage(entry) : extractEmailFromObject(entry)) ||
      lookupEntry?.email ||
      "";

    const existing = map.get(uid);
    if (existing) {
      existing.messages.push(item);
      existing.lastText = item.text || existing.lastText;
      existing.lastAt = item.createdAt || existing.lastAt;
      if (entryEmail && !existing.userEmail) {
        existing.userEmail = entryEmail;
      }
      if (entryName && !hasRealName.has(uid)) {
        existing.userName = entryName;
        existing.hasResolvedName = true;
        hasRealName.add(uid);
      } else if (entryEmail && !hasRealName.has(uid) && existing.userName.startsWith("Cliente ")) {
        existing.userName = entryEmail;
      }
    } else {
      if (entryName) hasRealName.add(uid);
      map.set(uid, {
        userId: uid,
        userName: entryName || entryEmail || `Cliente ${uid.slice(0, 8)}`,
        userEmail: entryEmail || undefined,
        hasResolvedName: Boolean(entryName),
        lastText: item.text,
        lastAt: item.createdAt,
        messages: [item],
      });
    }
  }

  return Array.from(map.values());
}

