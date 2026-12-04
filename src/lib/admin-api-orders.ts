import { adminFetch, unwrapItems, unwrapEntity } from "./admin-api-core";
import type { Order, OrderStatus, AdminProfile, AdminProfileUpdate } from "./admin-api-core";

// 5. Orders (/api/admin/orders)
export type OrderPage = {
  items: Order[];
  hasMore: boolean;
  nextCursor: string | null;
};

export async function listOrders(
  token: string,
  onUnauthorized?: () => void,
  cursor?: string | null
): Promise<OrderPage> {
  const params = new URLSearchParams({ limit: "50" });
  if (cursor) params.set("cursor", cursor);
  const data = await adminFetch<unknown>(`/api/admin/orders?${params.toString()}`, {
    token,
    onUnauthorized,
  });
  const record = data && typeof data === "object" ? data as Record<string, unknown> : {};
  return {
    items: unwrapItems<Order>(data, ["orders"]),
    hasMore: record.hasMore === true,
    nextCursor: typeof record.nextCursor === "string" ? record.nextCursor : null,
  };
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  token: string,
  onUnauthorized?: () => void
): Promise<Order> {
  // Strict extra="forbid": enviar exclusivamente { status }
  const data = await adminFetch<unknown>(
    `/api/admin/orders/${encodeURIComponent(orderId)}`,
    {
      method: "PATCH",
      token,
      onUnauthorized,
      body: JSON.stringify({ status }),
    }
  );
  return unwrapEntity<Order>(data, ["order"]);
}

// 6. Admin Profile (/api/admin/usuario)
export async function getAdminProfile(
  token: string,
  onUnauthorized?: () => void
): Promise<AdminProfile> {
  const data = await adminFetch<unknown>("/api/admin/usuario", { token, onUnauthorized });
  return unwrapEntity<AdminProfile>(data, ["usuario", "profile", "user"]);
}

export async function updateAdminProfile(
  payload: AdminProfileUpdate,
  token: string,
  onUnauthorized?: () => void
): Promise<AdminProfile> {
  const data = await adminFetch<unknown>("/api/admin/usuario", {
    method: "PUT",
    token,
    onUnauthorized,
    body: JSON.stringify(payload),
  });
  return unwrapEntity<AdminProfile>(data, ["usuario", "profile", "user"]);
}

