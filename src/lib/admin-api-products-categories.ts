import { adminFetch, unwrapItems, unwrapEntity } from "./admin-api-core";
import type { Product, Category } from "./admin-api-core";

// 2. Products (/api/admin/products)
export async function listProducts(token: string, onUnauthorized?: () => void): Promise<Product[]> {
  const data = await adminFetch<unknown>("/api/admin/products", { token, onUnauthorized });
  return unwrapItems<Product>(data, ["products"]);
}

export async function getProductById(
  productId: string,
  token: string,
  onUnauthorized?: () => void
): Promise<Product> {
  const data = await adminFetch<unknown>(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    { token, onUnauthorized }
  );
  return unwrapEntity<Product>(data, ["product"]);
}

export async function createProductItem(
  payload: Record<string, unknown>,
  token: string,
  onUnauthorized?: () => void
): Promise<Product> {
  const data = await adminFetch<unknown>("/api/admin/products", {
    method: "POST",
    token,
    onUnauthorized,
    body: JSON.stringify(payload),
  });
  return unwrapEntity<Product>(data, ["product"]);
}

export async function updateProductItem(
  productId: string,
  payload: Record<string, unknown>,
  token: string,
  onUnauthorized?: () => void
): Promise<Product> {
  const data = await adminFetch<unknown>(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      token,
      onUnauthorized,
      body: JSON.stringify(payload),
    }
  );
  return unwrapEntity<Product>(data, ["product"]);
}

export async function deleteProductItem(
  productId: string,
  token: string,
  onUnauthorized?: () => void
): Promise<void> {
  await adminFetch<unknown>(`/api/admin/products/${encodeURIComponent(productId)}`, {
    method: "DELETE",
    token,
    onUnauthorized,
  });
}

// 3. Categories (/api/admin/categories)
export async function listCategories(token: string, onUnauthorized?: () => void): Promise<Category[]> {
  const data = await adminFetch<unknown>("/api/admin/categories", { token, onUnauthorized });
  return unwrapItems<Category>(data, ["categories"]);
}

export async function createCategoryItem(
  payload: Record<string, unknown>,
  token: string,
  onUnauthorized?: () => void
): Promise<Category> {
  const data = await adminFetch<unknown>("/api/admin/categories", {
    method: "POST",
    token,
    onUnauthorized,
    body: JSON.stringify(payload),
  });
  return unwrapEntity<Category>(data, ["category"]);
}

export async function updateCategoryItem(
  categoryId: string,
  payload: Record<string, unknown>,
  token: string,
  onUnauthorized?: () => void
): Promise<Category> {
  const data = await adminFetch<unknown>(
    `/api/admin/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "PATCH",
      token,
      onUnauthorized,
      body: JSON.stringify(payload),
    }
  );
  return unwrapEntity<Category>(data, ["category"]);
}

export async function deleteCategoryItem(
  categoryId: string,
  token: string,
  onUnauthorized?: () => void
): Promise<void> {
  await adminFetch<unknown>(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
    method: "DELETE",
    token,
    onUnauthorized,
  });
}

