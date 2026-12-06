import { adminFetch } from "./admin-api-core";

export type ActiveUsersSnapshot = {
  activeUsers: number;
  measuredAt: string;
  activeWindowSeconds: number;
};

export type ActiveUsersRange = "day" | "7d" | "15d" | "30d" | "months" | "year";

export type ActiveUsersHistoryPoint = {
  label: string;
  current: number;
  previous: number;
  currentDetail?: string;
  previousDetail?: string;
};

export type ActiveUsersHistoryResponse = {
  range: ActiveUsersRange;
  points: ActiveUsersHistoryPoint[];
  measuredAt?: string;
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

export async function getActiveUsersHistory(
  token: string,
  range: ActiveUsersRange,
  optionsOrOnUnauthorized?: { day?: string; month?: string; year?: string } | (() => void),
  maybeOnUnauthorized?: () => void
): Promise<ActiveUsersHistoryResponse> {
  const options =
    typeof optionsOrOnUnauthorized === "function" ? {} : optionsOrOnUnauthorized ?? {};
  const onUnauthorized =
    typeof optionsOrOnUnauthorized === "function"
      ? optionsOrOnUnauthorized
      : maybeOnUnauthorized;

  const params = new URLSearchParams({ range });
  if (options.day) {
    params.set("day", options.day);
  }
  if (options.month) {
    params.set("month", options.month);
  }
  if (options.year) {
    params.set("year", options.year);
  }
  return adminFetch<ActiveUsersHistoryResponse>(
    `/api/admin/presence/history?${params.toString()}`,
    {
      token,
      onUnauthorized,
    }
  );
}


export type BestSellingProduct = {
  productId: string;
  name: string;
  imageUrl?: string;
  image_url?: string;
  images?: string[];
  thumbnailUrl?: string;
  thumbnail?: string;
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
