import { AdminApiError, emitPreviewCookieEvent, PREVIEW_COOKIE_CLEARED_EVENT } from "./admin-api-session";

export function extractErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.detail === "string") {
      if (obj.detail === "ACCESS_DENIED") {
        return "Esta cuenta no tiene permisos de administrador.";
      }
      if (obj.detail === "CATEGORY_ALREADY_EXISTS") {
        return "Ya existe una categoría con ese nombre.";
      }
      if (obj.detail === "COUPON_ALREADY_EXISTS") {
        return "Ya existe un cupón con ese código.";
      }
      if (obj.detail === "COUPON_NOT_FOUND") {
        return "El cupón ya no existe.";
      }
      return obj.detail;
    }
    if (Array.isArray(obj.detail) && obj.detail.length > 0) {
      const first = obj.detail[0] as Record<string, unknown>;
      const loc = Array.isArray(first?.loc) ? first.loc.join(".") : "";
      const msg = typeof first?.msg === "string" ? first.msg : "Datos inválidos.";
      return loc ? `${loc}: ${msg}` : msg;
    }
    if (typeof obj.message === "string") return obj.message;
    if (typeof obj.error === "string") return obj.error;
  }
  return `Error en la solicitud (HTTP ${status}).`;
}

export function isHtmlPayload(contentType: string, text: string): boolean {
  if (/text\/html/i.test(contentType)) return true;
  const trimmed = text.trimStart();
  return /^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed);
}

export function extractHtmlTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1]?.replace(/\s+/g, " ").trim() ?? "";
}

export function safeUrlPath(rawUrl: string): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl);
    return parsed.pathname || rawUrl;
  } catch {
    return rawUrl;
  }
}

export function parseResponseBody(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function fetchDirectBackend<T>(
  apiBase: string,
  path: string,
  init: RequestInit,
  requestHeaders: Headers,
  onUnauthorized?: () => void
): Promise<{ ok: true; data: T } | { ok: false; apiError?: AdminApiError }> {
  const directUrl = `${apiBase}${path.startsWith("/") ? path : `/${path}`}`;
  let response: Response;
  try {
    response = await fetch(directUrl, {
      ...init,
      headers: requestHeaders,
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    return { ok: false };
  }

  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();
  const parsed = parseResponseBody(text);

  if (response.ok && isHtmlPayload(contentType, text)) {
    return { ok: false };
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      onUnauthorized?.();
    }
    return {
      ok: false,
      apiError: new AdminApiError(
        extractErrorMessage(parsed, response.status),
        response.status,
        parsed
      ),
    };
  }

  return { ok: true, data: (parsed ?? {}) as T };
}

export function unwrapItems<T>(data: unknown, fallbackKeys: string[] = []): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["items", "data", "results", ...fallbackKeys]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

export function unwrapEntity<T>(data: unknown, fallbackKeys: string[] = []): T {
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["item", "data", ...fallbackKeys]) {
      if (record[key] && typeof record[key] === "object" && !Array.isArray(record[key])) {
        return record[key] as T;
      }
    }
  }
  return data as T;
}

