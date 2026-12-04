import { extractNameFromObject, extractEmailFromObject } from "./admin-api-message-fields";

export function buildTopLevelUserLookup(raw: unknown): Map<string, { name?: string; email?: string }> {
  const lookup = new Map<string, { name?: string; email?: string }>();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return lookup;
  const record = raw as Record<string, unknown>;
  for (const key of ["users", "usuarios", "customers", "clients", "profiles"]) {
    const bucket = record[key];
    if (Array.isArray(bucket)) {
      for (const item of bucket) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const userObj = item as Record<string, unknown>;
        const uid = String(userObj.id ?? userObj._id ?? userObj.userId ?? userObj.user_id ?? "");
        if (!uid) continue;
        const name = extractNameFromObject(userObj);
        const email = extractEmailFromObject(userObj);
        if (name || email) lookup.set(uid, { name: name || undefined, email: email || undefined });
      }
    } else if (bucket && typeof bucket === "object") {
      for (const [uid, value] of Object.entries(bucket as Record<string, unknown>)) {
        if (!uid || !value || typeof value !== "object" || Array.isArray(value)) continue;
        const userObj = value as Record<string, unknown>;
        const name = extractNameFromObject(userObj);
        const email = extractEmailFromObject(userObj);
        if (name || email) lookup.set(uid, { name: name || undefined, email: email || undefined });
      }
    }
  }
  return lookup;
}

function isPlaceholderClientName(value: string, uid?: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;
  if (
    normalized === "cliente" ||
    normalized === "usuario" ||
    normalized === "user" ||
    normalized === "client"
  ) {
    return true;
  }
  if (uid) {
    const uidLower = uid.trim().toLowerCase();
    if (
      normalized === uidLower ||
      normalized === `cliente ${uidLower}` ||
      normalized === `cliente ${uidLower.slice(0, 8)}` ||
      normalized === `usuario ${uidLower}` ||
      normalized === `usuario ${uidLower.slice(0, 8)}`
    ) {
      return true;
    }
  }
  return (
    /^cliente\s+[a-f0-9-]{6,}$/i.test(normalized) ||
    /^usuario\s+[a-f0-9-]{6,}$/i.test(normalized)
  );
}

export function cleanResolvedName(value: string, uid: string): string {
  const trimmed = value.trim();
  return isPlaceholderClientName(trimmed, uid) ? "" : trimmed;
}

