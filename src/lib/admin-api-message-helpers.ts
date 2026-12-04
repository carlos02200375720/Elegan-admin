import type { MessageItem } from "./admin-api-core";

// 7. Messages (/api/admin/messages)
function pickNonEmptyString(values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    }
  }
  return "";
}

export function isMessageFromAdminRaw(entry: Record<string, unknown>): boolean {
  if (entry.fromAdmin === true || entry.isAdmin === true || entry.from_admin === true || entry.is_admin === true) {
    return true;
  }
  const role = String(entry.senderRole ?? entry.sender_role ?? entry.sender ?? entry.role ?? "").toLowerCase();
  return role === "admin" || role === "administrador" || role === "staff" || role === "support";
}

export function extractNameFromObject(obj: Record<string, unknown>): string {
  const direct = pickNonEmptyString([
    obj.userName,
    obj.user_name,
    obj.username,
    obj.customerName,
    obj.customer_name,
    obj.clientName,
    obj.client_name,
    obj.clienteNombre,
    obj.cliente_nombre,
    obj.usuarioNombre,
    obj.usuario_nombre,
    obj.nombreUsuario,
    obj.nombre_usuario,
    obj.senderName,
    obj.sender_name,
    obj.authorName,
    obj.author_name,
    obj.fullName,
    obj.full_name,
    obj.displayName,
    obj.display_name,
    obj.nombreCompleto,
    obj.nombre_completo,
    obj.nombres,
    obj.nombre,
    obj.name,
  ]);
  if (direct) return direct;

  const first = pickNonEmptyString([obj.firstName, obj.first_name, obj.primerNombre]);
  const last = pickNonEmptyString([obj.lastName, obj.last_name, obj.apellido, obj.apellidos]);
  const combined = [first, last].filter(Boolean).join(" ").trim();
  if (combined) return combined;

  for (const nestedKey of ["user", "customer", "client", "usuario", "cliente", "sender", "profile", "account", "cuenta"]) {
    const nested = obj[nestedKey];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const nestedName = extractNameFromObject(nested as Record<string, unknown>);
      if (nestedName) return nestedName;
    }
  }
  return "";
}

export function extractEmailFromObject(obj: Record<string, unknown>): string {
  const direct = pickNonEmptyString([
    obj.userEmail,
    obj.user_email,
    obj.customerEmail,
    obj.customer_email,
    obj.clientEmail,
    obj.client_email,
    obj.senderEmail,
    obj.sender_email,
    obj.correo,
    obj.email,
  ]);
  if (direct) return direct;

  for (const nestedKey of ["user", "customer", "client", "usuario", "cliente", "sender", "profile", "account", "cuenta"]) {
    const nested = obj[nestedKey];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const nestedEmail = extractEmailFromObject(nested as Record<string, unknown>);
      if (nestedEmail) return nestedEmail;
    }
  }
  return "";
}

export function extractClientNameFromAdminMessage(obj: Record<string, unknown>): string {
  const direct = pickNonEmptyString([
    obj.userName,
    obj.user_name,
    obj.username,
    obj.customerName,
    obj.customer_name,
    obj.clientName,
    obj.client_name,
    obj.clienteNombre,
    obj.cliente_nombre,
    obj.usuarioNombre,
    obj.usuario_nombre,
    obj.nombreUsuario,
    obj.nombre_usuario,
    obj.recipientName,
    obj.recipient_name,
  ]);
  if (direct) return direct;

  for (const nestedKey of ["user", "customer", "client", "usuario", "cliente", "recipient", "targetUser"]) {
    const nested = obj[nestedKey];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const nestedName = extractNameFromObject(nested as Record<string, unknown>);
      if (nestedName) return nestedName;
    }
  }
  return "";
}

export function extractClientEmailFromAdminMessage(obj: Record<string, unknown>): string {
  const direct = pickNonEmptyString([
    obj.userEmail,
    obj.user_email,
    obj.customerEmail,
    obj.customer_email,
    obj.clientEmail,
    obj.client_email,
    obj.recipientEmail,
    obj.recipient_email,
  ]);
  if (direct) return direct;

  for (const nestedKey of ["user", "customer", "client", "usuario", "cliente", "recipient", "targetUser"]) {
    const nested = obj[nestedKey];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const nestedEmail = extractEmailFromObject(nested as Record<string, unknown>);
      if (nestedEmail) return nestedEmail;
    }
  }
  return "";
}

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

