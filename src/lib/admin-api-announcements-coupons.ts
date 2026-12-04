import { adminFetch, unwrapItems, unwrapEntity } from "./admin-api-core";
import type { Announcement, AnnouncementCreateInput, AnnouncementUpdateInput, Coupon } from "./admin-api-core";

// 4. Announcements (/api/admin/announcements)
export async function listAnnouncements(
  token: string,
  onUnauthorized?: () => void
): Promise<Announcement[]> {
  const data = await adminFetch<unknown>("/api/admin/announcements", { token, onUnauthorized });
  return unwrapItems<Announcement>(data, ["announcements"]);
}

export async function createAnnouncementItem(
  payload: AnnouncementCreateInput,
  token: string,
  onUnauthorized?: () => void
): Promise<Announcement> {
  const data = await adminFetch<unknown>("/api/admin/announcements", {
    method: "POST",
    token,
    onUnauthorized,
    body: JSON.stringify(payload),
  });
  return unwrapEntity<Announcement>(data, ["announcement"]);
}

export async function updateAnnouncementItem(
  announcementId: string,
  payload: AnnouncementUpdateInput,
  token: string,
  onUnauthorized?: () => void
): Promise<Announcement> {
  const data = await adminFetch<unknown>(
    `/api/admin/announcements/${encodeURIComponent(announcementId)}`,
    {
      method: "PATCH",
      token,
      onUnauthorized,
      body: JSON.stringify(payload),
    }
  );
  return unwrapEntity<Announcement>(data, ["announcement"]);
}

export async function deleteAnnouncementItem(
  announcementId: string,
  token: string,
  onUnauthorized?: () => void
): Promise<void> {
  await adminFetch<unknown>(`/api/admin/announcements/${encodeURIComponent(announcementId)}`, {
    method: "DELETE",
    token,
    onUnauthorized,
  });
}

// Cupones (/api/admin/coupons)
export async function listCoupons(token: string, onUnauthorized?: () => void): Promise<Coupon[]> {
  const data = await adminFetch<unknown>("/api/admin/coupons", { token, onUnauthorized });
  return unwrapItems<Coupon>(data, ["coupons"]);
}

export async function createCouponItem(
  payload: { code: string; discountType: "percentage" | "fixed"; discountValue: number; isActive: boolean },
  token: string,
  onUnauthorized?: () => void
): Promise<unknown> {
  return adminFetch<unknown>("/api/admin/coupons", {
    method: "POST", token, onUnauthorized, body: JSON.stringify(payload),
  });
}

export async function updateCouponItem(
  code: string,
  payload: { discountType?: "percentage" | "fixed"; discountValue?: number; isActive?: boolean },
  token: string,
  onUnauthorized?: () => void
): Promise<unknown> {
  return adminFetch<unknown>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
    method: "PATCH", token, onUnauthorized, body: JSON.stringify(payload),
  });
}

export async function deleteCouponItem(
  code: string,
  token: string,
  onUnauthorized?: () => void
): Promise<void> {
  await adminFetch<unknown>(`/api/admin/coupons/${encodeURIComponent(code)}`, {
    method: "DELETE", token, onUnauthorized,
  });
}

