import { adminFetch, AdminApiError, getApiBase, fetchDirectBackend, emitPreviewCookieEvent, PREVIEW_COOKIE_CLEARED_EVENT } from "./admin-api-core";
import type { UploadedMedia } from "./admin-api-core";

// 8. Media (/api/admin/media)
function extractUploadedMedia(raw: unknown): UploadedMedia | null {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^(https?:\/\/|\/)/i.test(trimmed)) {
      return { url: trimmed };
    }
    return null;
  }

  if (Array.isArray(raw) && raw.length > 0) {
    return extractUploadedMedia(raw[0]);
  }

  if (!raw || typeof raw !== "object") {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const urlKeys = [
    "url",
    "imageUrl",
    "image_url",
    "publicUrl",
    "public_url",
    "mediaUrl",
    "media_url",
    "fileUrl",
    "file_url",
    "signedUrl",
    "signed_url",
    "downloadUrl",
    "download_url",
    "secure_url",
    "location",
    "src",
  ];

  for (const key of urlKeys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return {
        url: value.trim(),
        objectName:
          typeof record.objectName === "string"
            ? record.objectName
            : typeof record.object_name === "string"
              ? record.object_name
              : undefined,
        contentType:
          typeof record.contentType === "string"
            ? record.contentType
            : typeof record.content_type === "string"
              ? record.content_type
              : undefined,
        size: typeof record.size === "number" ? record.size : undefined,
      };
    }
  }

  for (const wrapperKey of ["data", "item", "media", "file", "result", "uploaded"]) {
    if (record[wrapperKey] !== undefined) {
      const nested = extractUploadedMedia(record[wrapperKey]);
      if (nested) return nested;
    }
  }

  return null;
}

function buildMediaFormData(file: File): FormData {
  const form = new FormData();
  form.append("file", file);
  form.append("name", file.name);
  return form;
}

export async function uploadAdminMedia(
  file: File,
  token: string,
  onUnauthorized?: () => void,
  supportAttachment = false
): Promise<UploadedMedia> {
  const apiBase = getApiBase();
  const endpoint = supportAttachment ? "/api/admin/media/support" : "/api/admin/media";
  let raw: unknown;

  // Los archivos multimedia no deben atravesar la función proxy de Vercel:
  // su límite de cuerpo de solicitud es mucho menor que el del backend.
  if (apiBase) {
    const requestHeaders = new Headers();
    requestHeaders.set("Authorization", `Bearer ${token}`);
    const direct = await fetchDirectBackend<unknown>(
      apiBase,
      endpoint,
      {
        method: "POST",
        body: buildMediaFormData(file),
      },
      requestHeaders,
      onUnauthorized
    );

    if (direct.ok) {
      raw = direct.data;
      emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
    } else if (direct.apiError) {
      throw direct.apiError;
    } else {
      raw = await adminFetch<unknown>(endpoint, {
        method: "POST",
        token,
        onUnauthorized,
        body: buildMediaFormData(file),
      });
    }
  } else {
    raw = await adminFetch<unknown>(endpoint, {
      method: "POST",
      token,
      onUnauthorized,
      body: buildMediaFormData(file),
    });
  }

  const uploaded = extractUploadedMedia(raw);
  if (!uploaded?.url) {
    const keys =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? Object.keys(raw as Record<string, unknown>).join(", ")
        : typeof raw;
    throw new AdminApiError(
      `No se recibió la URL de ${file.name}${keys ? ` (respuesta: ${keys})` : ""}.`,
      500,
      raw
    );
  }
  return uploaded;
}


export function resolveAdminMessageMediaUrl(rawUrl: string): string {
  const value = rawUrl.trim();
  if (!value) return "";
  if (value.startsWith("https://")) return value;
  if (value.startsWith("/api/movil/messages/media/")) {
    const base = getApiBase();
    const adminPath = value.replace(
      "/api/movil/messages/media/",
      "/api/admin/messages/media/"
    );
    return base ? `${base}${adminPath}` : adminPath;
  }
  return value;
}

