import type { Product, ShippingMethod } from "@/lib/admin-api";

export function formatProductPrice(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) return "—";
  return "$" + value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
export function parseWholeAmount(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
export type ShippingMethodDraft = Omit<ShippingMethod, "price"> & {
  price: string;
};
export function toShippingMethodDrafts(methods?: ShippingMethod[]): ShippingMethodDraft[] {
  if (!Array.isArray(methods)) return [];
  return methods.map((method) => ({
    ...method,
    price:
      method.price !== undefined &&
      method.price !== null &&
      Number.isFinite(Number(method.price))
        ? String(method.price)
        : "",
  }));
}
export function parseShippingMethods(methods: ShippingMethodDraft[]): ShippingMethod[] | null {
  const parsed: ShippingMethod[] = [];
  for (const method of methods) {
    const rawPrice = method.price.trim();
    const numericPrice = parseWholeAmount(rawPrice);
    if (
      !method.name.trim() ||
      !method.deliveryTime.trim() ||
      !method.origin.trim() ||
      rawPrice === "" ||
      numericPrice === null
    ) {
      return null;
    }
    parsed.push({
      id: method.id,
      name: method.name.trim(),
      price: numericPrice,
      deliveryTime: method.deliveryTime.trim(),
      origin: method.origin.trim(),
    });
  }
  return parsed;
}
export function getProductImages(product: Product | null): string[] {
  if (!product) return [];
  const list = Array.isArray(product.images)
    ? product.images
        .map((url) => (typeof url === "string" ? url.trim() : ""))
        .filter(Boolean)
    : [];
  if (list.length > 0) return list;
  const cover = typeof product.imageUrl === "string" ? product.imageUrl.trim() : "";
  return cover ? [cover] : [];
}
