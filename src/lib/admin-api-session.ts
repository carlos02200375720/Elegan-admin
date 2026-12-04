export const TOKEN_STORAGE_KEY = "elegan_admin_token";
export const PREVIEW_COOKIE_BLOCKED_EVENT = "elegan:preview-cookie-blocked";
export const PREVIEW_COOKIE_CLEARED_EVENT = "elegan:preview-cookie-cleared";

let runtimeApiBase = "";
let preferDirectBackend = false;

function normalizeApiBase(raw?: string): string {
  const trimmed = (raw ?? "").trim();
  if (!/^https?:\/\//i.test(trimmed)) return "";
  return trimmed
    .replace(/\/+$/, "")
    .replace(/\/api\/admin$/i, "")
    .replace(/\/api$/i, "");
}

export function setRuntimeApiBase(url?: string): void {
  const normalized = normalizeApiBase(url);
  if (normalized) {
    runtimeApiBase = normalized;
  }
}

export function getApiBase(): string {
  return runtimeApiBase || normalizeApiBase(process.env.NEXT_PUBLIC_API_BASE_URL);
}

export function isPreviewCookieCheckError(err: unknown): boolean {
  if (!(err instanceof AdminApiError)) return false;
  if (!err.detail || typeof err.detail !== "object") return false;
  return Boolean((err.detail as Record<string, unknown>).cookieCheck);
}

let previewCookieBlocked = false;

export function isPreviewCookieBlocked(): boolean {
  return previewCookieBlocked;
}

export function emitPreviewCookieEvent(name: string): void {
  previewCookieBlocked = name === PREVIEW_COOKIE_BLOCKED_EVENT;
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name));
}

export async function requestPreviewStorageAccess(): Promise<boolean> {
  if (typeof document === "undefined") return false;
  const doc = document as Document & {
    requestStorageAccess?: () => Promise<void>;
  };
  if (typeof doc.requestStorageAccess !== "function") return false;
  try {
    await doc.requestStorageAccess();
    return true;
  } catch {
    return false;
  }
}

export function getStoredToken(): string {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export class AdminApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.detail = detail;
  }
}


export function setPreferDirectBackend(value: boolean): void { preferDirectBackend = value; }
export function isPreferDirectBackend(): boolean { return preferDirectBackend; }
