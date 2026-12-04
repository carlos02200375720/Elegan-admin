import { adminFetch, AdminApiError, unwrapEntity } from "./admin-api-core";
import type { AdminUser } from "./admin-api-core";

// 1. Auth (/api/admin/auth)
export async function loginWithPassword(
  email: string,
  password: string
): Promise<{ token: string; user?: AdminUser }> {
  const data = await adminFetch<{ token?: string; access_token?: string; user?: AdminUser }>(
    "/api/admin/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }
  );
  const token = data.token ?? data.access_token ?? "";
  if (!token) {
    throw new AdminApiError("El backend no devolvió un token de sesión.", 500);
  }
  return { token, user: data.user };
}

export async function loginWithGoogleCredential(
  credential: string
): Promise<{ token: string; user?: AdminUser }> {
  const candidateKeys = ["idToken", "credential", "token"] as const;
  let lastError: unknown = null;

  for (const key of candidateKeys) {
    try {
      const data = await adminFetch<{ token?: string; access_token?: string; user?: AdminUser }>(
        "/api/admin/auth/google",
        {
          method: "POST",
          body: JSON.stringify({ [key]: credential }),
        }
      );
      const token = data.token ?? data.access_token ?? "";
      if (!token) {
        throw new AdminApiError("El backend no devolvió un token de sesión.", 500);
      }
      return { token, user: data.user };
    } catch (err) {
      lastError = err;
      if (err instanceof AdminApiError && err.status === 422) {
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AdminApiError("No se pudo iniciar sesión con Google.", 400);
}

export async function fetchAuthMe(token: string, onUnauthorized?: () => void): Promise<AdminUser> {
  const data = await adminFetch<unknown>("/api/admin/auth/me", { token, onUnauthorized });
  return unwrapEntity<AdminUser>(data, ["user", "admin"]);
}

export async function logoutAdminSession(token: string): Promise<void> {
  if (!token) return;
  try {
    await adminFetch<unknown>("/api/admin/auth/logout", {
      method: "POST",
      token,
    });
  } catch {
    // El cierre de sesión local siempre debe completarse aunque el token ya haya expirado.
  }
}

