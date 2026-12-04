import { adminFetch, unwrapItems, unwrapEntity, AdminApiError, getApiBase, safeUrlPath, fetchDirectBackend, emitPreviewCookieEvent, PREVIEW_COOKIE_CLEARED_EVENT, PREVIEW_COOKIE_BLOCKED_EVENT, setPreferDirectBackend, isPreferDirectBackend } from "./admin-api-core";

export type BankAccount = {
  id: string; bankName: string; accountNumber: string; accountType: string;
  holderName: string; holderDocument?: string; isActive: boolean;
};
export async function listBankAccounts(token: string, onUnauthorized?: () => void): Promise<BankAccount[]> {
  const data = await adminFetch<unknown>("/api/admin/bank-accounts", { token, onUnauthorized });
  return unwrapItems<BankAccount>(data);
}
export async function createBankAccount(payload: Omit<BankAccount, "id">, token: string, onUnauthorized?: () => void): Promise<BankAccount> {
  const data = await adminFetch<unknown>("/api/admin/bank-accounts", { method: "POST", token, onUnauthorized, body: JSON.stringify(payload) });
  return unwrapEntity<BankAccount>(data);
}
export async function updateBankAccount(id: string, payload: Partial<BankAccount>, token: string, onUnauthorized?: () => void): Promise<BankAccount> {
  const data = await adminFetch<unknown>(`/api/admin/bank-accounts/${encodeURIComponent(id)}`, { method: "PATCH", token, onUnauthorized, body: JSON.stringify(payload) });
  return unwrapEntity<BankAccount>(data);
}
export async function deleteBankAccount(id: string, token: string, onUnauthorized?: () => void): Promise<void> {
  await adminFetch<unknown>(`/api/admin/bank-accounts/${encodeURIComponent(id)}`, { method: "DELETE", token, onUnauthorized });
}
export async function reviewTransferPayment(orderId: string, approved: boolean, note: string, token: string, onUnauthorized?: () => void): Promise<void> {
  await adminFetch<unknown>(`/api/admin/orders/${encodeURIComponent(orderId)}/payment-review`, { method: "PATCH", token, onUnauthorized, body: JSON.stringify({ approved, note }) });
}

export async function getOrderProof(orderId: string, token: string, onUnauthorized?: () => void): Promise<Blob> {
  const proofPath = `/api/admin/orders/${encodeURIComponent(orderId)}/proof`;
  const apiBase = getApiBase();

  const tryDirect = async (): Promise<Blob | null> => {
    if (!apiBase) return null;
    try {
      const directRes = await fetch(`${apiBase}${proofPath}`, {
        headers: { Authorization: `Bearer ${token}` },
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
      });
      if (!directRes.ok) {
        if (directRes.status === 401 || directRes.status === 403) onUnauthorized?.();
        throw new AdminApiError("No se pudo abrir el comprobante del pedido.", directRes.status);
      }
      const ct = directRes.headers.get("content-type") ?? "";
      if (/text\/html/i.test(ct)) return null;
      setPreferDirectBackend(true);
      emitPreviewCookieEvent(PREVIEW_COOKIE_CLEARED_EVENT);
      return directRes.blob();
    } catch (err) {
      if (err instanceof AdminApiError) throw err;
      return null;
    }
  };

  if (isPreferDirectBackend() && apiBase) {
    const blob = await tryDirect();
    if (blob) return blob;
  }

  let response: Response;
  try {
    response = await fetch(proofPath, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    const blob = await tryDirect();
    if (blob) return blob;
    throw new AdminApiError("No se pudo cargar el comprobante.", 0);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const finalPath = safeUrlPath(response.url);
  if (response.ok && (/text\/html/i.test(contentType) || /__cookie_check\.html/i.test(finalPath))) {
    const blob = await tryDirect();
    if (blob) return blob;
    emitPreviewCookieEvent(PREVIEW_COOKIE_BLOCKED_EVENT);
    throw new AdminApiError(
      "La vista previa bloqueó la descarga del comprobante (/__cookie_check.html). Abre la app en una pestaña nueva e intenta nuevamente.",
      401,
      { previewHtml: true, cookieCheck: true }
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) onUnauthorized?.();
    throw new AdminApiError("No se pudo abrir el comprobante del pedido.", response.status);
  }
  return response.blob();
}


export type CashOnDeliveryConfig = {
  enabled: boolean;
  message: string;
  termsVersion?: string;
};

export async function getCashOnDeliveryConfig(
  token: string,
  onUnauthorized?: () => void
): Promise<CashOnDeliveryConfig> {
  return adminFetch<CashOnDeliveryConfig>("/api/admin/cash-on-delivery", {
    token,
    onUnauthorized,
  });
}

export async function updateCashOnDeliveryConfig(
  payload: Pick<CashOnDeliveryConfig, "enabled" | "message">,
  token: string,
  onUnauthorized?: () => void
): Promise<CashOnDeliveryConfig> {
  return adminFetch<CashOnDeliveryConfig>("/api/admin/cash-on-delivery", {
    method: "PUT",
    token,
    onUnauthorized,
    body: JSON.stringify(payload),
  });
}

