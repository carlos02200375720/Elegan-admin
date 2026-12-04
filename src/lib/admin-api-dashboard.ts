import { adminFetch } from "./admin-api-core";

export type ActiveUsersSnapshot = {
  activeUsers: number;
  measuredAt: string;
  activeWindowSeconds: number;
};

export async function getActiveUsers(
  token: string,
  onUnauthorized?: () => void
): Promise<ActiveUsersSnapshot> {
  return adminFetch<ActiveUsersSnapshot>("/api/admin/presence/active-users", {
    token,
    onUnauthorized,
  });
}


export type BestSellingProduct = {
  productId: string;
  name: string;
  unitsSold: number;
  ordersCount: number;
  productValue: number;
};

export type BestSellersSummary = {
  topProducts: BestSellingProduct[];
  ordersCount: number;
  unitsSold: number;
  productValue: number;
  measuredAt: string;
};

export async function getBestSellersSummary(
  token: string,
  options: { limit?: number; startDate?: string; endDate?: string } = {},
  onUnauthorized?: () => void
): Promise<BestSellersSummary> {
  const params = new URLSearchParams({
    limit: String(Math.min(100, Math.max(1, options.limit ?? 5))),
  });
  if (options.startDate) params.set("startDate", options.startDate);
  if (options.endDate) params.set("endDate", options.endDate);
  return adminFetch<BestSellersSummary>(`/api/admin/orders/best-sellers?${params.toString()}`, {
    token,
    onUnauthorized,
  });
}

export type CartSummary = {
  totalUnits: number;
  cartItems: number;
  uniqueProducts: number;
  customersWithCart: number;
  measuredAt: string;
};

export async function getCartSummary(
  token: string,
  onUnauthorized?: () => void
): Promise<CartSummary> {
  return adminFetch<CartSummary>("/api/admin/cart/summary", {
    token,
    onUnauthorized,
  });
}
