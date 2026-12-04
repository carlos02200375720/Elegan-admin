import { AdminApiError, getApiBase, emitPreviewCookieEvent, PREVIEW_COOKIE_CLEARED_EVENT, PREVIEW_COOKIE_BLOCKED_EVENT, requestPreviewStorageAccess, isPreferDirectBackend, setPreferDirectBackend } from "./admin-api-session";
import { fetchDirectBackend, parseResponseBody, isHtmlPayload, extractHtmlTitle, safeUrlPath, extractErrorMessage } from "./admin-api-response";

export async function adminFetch<T>(
  path: string,
  options: RequestInit & { token?: string; onUnauthorized?: () => void } = {}
): Promise<T> {
  const { token, onUnauthorized, headers, ...init } = options;
  const requestHeaders = new Headers(headers);

  if (token) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }
  if (init.body && !(init.body instanceof FormData) && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const apiBase = getApiBase();
  if (isPreferDirectBackend() && apiBase) {
    const direct = await fetchDirectBackend<T>(
      apiBase,
      path,
      init,
      requestHeaders,
      onUnauthorized
    );
    if (direct.ok) {
      emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
      return direct.data;
    }
    if (direct.apiError) {
      throw direct.apiError;
    }
    setPreferDirectBackend(false);
  }

  let triedStorageAccess = false;

  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response;
    try {
      // Llamada same-origin hacia el proxy de Next.js (/api/admin/[...path]) para evitar bloqueos de CORS
      response = await fetch(path, {
        ...init,
        headers: requestHeaders,
        credentials: "include",
        cache: "no-store",
      });
    } catch (fetchErr) {
      if (apiBase) {
        const direct = await fetchDirectBackend<T>(
          apiBase,
          path,
          init,
          requestHeaders,
          onUnauthorized
        );
        if (direct.ok) {
          setPreferDirectBackend(true);
          emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
          return direct.data;
        }
        if (direct.apiError) {
          throw direct.apiError;
        }
      }
      const reason =
        fetchErr instanceof Error && fetchErr.message ? ` (${fetchErr.message})` : "";
      throw new AdminApiError(
        `No se pudo conectar con el servidor del panel${reason}. Verifica tu conexión e intenta nuevamente.`,
        0
      );
    }

    const upstreamStatusHeader = response.headers.get("x-proxy-upstream-status");
    const effectiveStatus = upstreamStatusHeader
      ? Number(upstreamStatusHeader) || response.status
      : response.status;
    const fromNextProxy = response.headers.get("x-admin-proxy") === "next-route";
    const contentType = response.headers.get("content-type") ?? "";
    const text = await response.text();
    const parsed = parseResponseBody(text);

    if (response.ok && isHtmlPayload(contentType, text)) {
      const title = extractHtmlTitle(text);
      const isWarmup = /Starting Server|warmup/i.test(text);
      if (attempt < 2 && isWarmup) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      const finalPath = safeUrlPath(response.url);
      const isCookieCheck =
        !fromNextProxy &&
        (/__cookie_check\.html/i.test(finalPath) || /cookie check/i.test(title));
      if (isCookieCheck) {
        if (!triedStorageAccess) {
          triedStorageAccess = true;
          const granted = await requestPreviewStorageAccess();
          if (granted) {
            continue;
          }
        }

        if (apiBase) {
          const direct = await fetchDirectBackend<T>(
            apiBase,
            path,
            init,
            requestHeaders,
            onUnauthorized
          );
          if (direct.ok) {
            setPreferDirectBackend(true);
            emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
            return direct.data;
          }
          if (direct.apiError) {
            setPreferDirectBackend(true);
            emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
            throw direct.apiError;
          }
        }

        emitPreviewCookieEvent(PREVIEW_COOKIE_BLOCKED_EVENT);
        throw new AdminApiError(
          "La vista previa bloqueó la petición porque falta renovar la cookie de seguridad del iframe (/__cookie_check.html). Abre la app en una pestaña nueva o permite las cookies de la vista previa e intenta nuevamente.",
          401,
          {
            previewHtml: true,
            cookieCheck: true,
            fromNextProxy,
            title,
            redirected: response.redirected,
            url: response.url,
          }
        );
      }
      const source = fromNextProxy ? "backend" : "proxy-preview";
      throw new AdminApiError(
        `Respuesta HTML inesperada en lugar de JSON [origen: ${source}, título: "${title || "sin título"}", redirigido: ${response.redirected ? "sí" : "no"}, ruta: ${finalPath || path}].`,
        502,
        {
          previewHtml: !fromNextProxy,
          fromNextProxy,
          title,
          redirected: response.redirected,
          url: response.url,
        }
      );
    }

    if (!response.ok) {
      if (effectiveStatus === 401 || effectiveStatus === 403) {
        onUnauthorized?.();
      }
      throw new AdminApiError(
        extractErrorMessage(parsed, effectiveStatus),
        effectiveStatus,
        parsed
      );
    }

    emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
    return (parsed ?? {}) as T;
  }

  throw new AdminApiError("No se obtuvo una respuesta válida del servidor.", 502);
}

