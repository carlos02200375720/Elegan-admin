"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  FolderTree,
  FileText,
  ShieldAlert,
  Building2,
  BrainCircuit,
  Truck,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  ShoppingBag,
  Ticket,
  UserCog,
  X,
} from "lucide-react";
import { useAdminAuth } from "./AdminAuthProvider";
import { PreviewCookieBanner } from "./PreviewCookieBanner";
import { getApiBase } from "@/lib/admin-api";

const NAV_ITEMS = [
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/ml", label: "Diagnóstico de ML", icon: BrainCircuit },
  { href: "/categorias", label: "Categorías", icon: FolderTree },
  { href: "/anuncios", label: "Anuncios", icon: Megaphone },
  { href: "/cupones", label: "Cupones", icon: Ticket },
  { href: "/cuentas-bancarias", label: "Cuentas bancarias", icon: Building2 },
  { href: "/contra-entrega", label: "Pago contra entrega", icon: Truck },
  { href: "/ordenes", label: "Órdenes", icon: ShoppingBag },
  { href: "/mensajes", label: "Mensajes", icon: MessageSquare },
  { href: "/politicas", label: "Políticas", icon: FileText },
  { href: "/moderacion", label: "Moderación", icon: ShieldAlert },
  { href: "/perfil", label: "Perfil", icon: UserCog },
];

type AdminShellProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  fixedHeight?: boolean;
  children: ReactNode;
};

const SIDEBAR_SCROLL_STORAGE_KEY = "elegan_admin_sidebar_scroll_top";
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
let savedSidebarScrollTop: number | null = null;

function readSavedSidebarScrollTop(): number | null {
  if (savedSidebarScrollTop !== null) return savedSidebarScrollTop;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SIDEBAR_SCROLL_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      savedSidebarScrollTop = parsed;
      return parsed;
    }
  } catch {
    // Ignorar si sessionStorage no está disponible.
  }
  return null;
}

function writeSavedSidebarScrollTop(scrollTop: number) {
  const safeTop = Math.max(0, scrollTop);
  savedSidebarScrollTop = safeTop;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SIDEBAR_SCROLL_STORAGE_KEY, String(safeTop));
  } catch {
    // Ignorar si sessionStorage no está disponible.
  }
}

export function AdminShell({
  title,
  subtitle,
  actions,
  fixedHeight = false,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const { user, token, logout } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const sidebarNavRef = useRef<HTMLElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const nav = sidebarNavRef.current;
    if (!nav) return;
    const saved = readSavedSidebarScrollTop();
    if (saved !== null) {
      nav.scrollTop = saved;
      return;
    }
    const activeLink = nav.querySelector<HTMLElement>(".nav-link.is-active");
    if (activeLink) {
      const navRect = nav.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      if (linkRect.top < navRect.top || linkRect.bottom > navRect.bottom) {
        activeLink.scrollIntoView({ block: "nearest" });
        writeSavedSidebarScrollTop(nav.scrollTop);
      }
    }
  }, [pathname]);

  function handleSidebarScroll() {
    const nav = sidebarNavRef.current;
    if (!nav) return;
    writeSavedSidebarScrollTop(nav.scrollTop);
  }

  function handleNavClick() {
    if (sidebarNavRef.current) {
      writeSavedSidebarScrollTop(sidebarNavRef.current.scrollTop);
    }
    setMobileOpen(false);
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;
    let hasConnectedBefore = false;
    let heartbeatWatchdog: ReturnType<typeof setInterval> | undefined;
    let lastHeartbeatAt = Date.now();

    const dispatchFullResync = () => {
      [
        "products",
        "store_categories",
        "announcements",
        "legal_documents",
        "orders",
        "cart",
        "supportMessages",
        "comments",
        "likes",
        "guardadas",
        "publication_shares",
        "coupons",
        "bank_accounts",
        "cash_on_delivery",
        "user_presence",
        "blocked_users",
        "comment_reports",
        "usuarios",
      ].forEach((collection) => {
        window.dispatchEvent(new CustomEvent("elegan:realtime", {
          detail: { type: "data_changed", collection, operation: "resync" },
        }));
      });
    };

    const connect = () => {
      if (disposed) return;
      const apiBase = getApiBase();
      if (!apiBase) {
        reconnectTimer = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 15000);
        return;
      }
      const wsBase = apiBase.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
      try {
        socket = new WebSocket(`${wsBase}/api/admin/events/ws`);
      } catch {
        reconnectTimer = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 15000);
        return;
      }
      socket.onopen = () => {
        lastHeartbeatAt = Date.now();
        socket?.send(JSON.stringify({ token }));
        heartbeatWatchdog = setInterval(() => {
          if (Date.now() - lastHeartbeatAt > 65000) {
            socket?.close();
          }
        }, 15000);
      };
      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data));
          if (payload.type === "heartbeat") {
            lastHeartbeatAt = Date.now();
            return;
          }
          if (payload.type === "connected") {
            lastHeartbeatAt = Date.now();
            retryDelay = 1000;
            if (hasConnectedBefore) dispatchFullResync();
            hasConnectedBefore = true;
          } else if (payload.type === "resync_required") {
            lastHeartbeatAt = Date.now();
            // El Change Stream se recuperó; cubrir los cambios perdidos.
            dispatchFullResync();
          } else if (payload.type === "data_changed" && typeof payload.collection === "string") {
            lastHeartbeatAt = Date.now();
            window.dispatchEvent(new CustomEvent("elegan:realtime", { detail: payload }));
          }
        } catch {
          // Ignorar eventos que no correspondan al contrato.
        }
      };
      socket.onerror = () => socket?.close();
      socket.onclose = () => {
        if (heartbeatWatchdog) clearInterval(heartbeatWatchdog);
        heartbeatWatchdog = undefined;
        if (disposed) return;
        reconnectTimer = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 15000);
      };
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatWatchdog) clearInterval(heartbeatWatchdog);
      socket?.close();
    };
  }, [token]);

  const displayName =
    (typeof user?.name === "string" && user.name) ||
    (typeof user?.email === "string" && user.email) ||
    "Administrador";

  return (
    <div className="workspace">
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="sidebar-head">
          <Link href="/" className="brand-mark" onClick={() => setMobileOpen(false)}>
            Elegan
          </Link>
          <button
            type="button"
            className="icon-button mobile-only"
            aria-label="Cerrar menú"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav
          ref={sidebarNavRef}
          className="sidebar-nav"
          aria-label="Navegación administrativa"
          onScroll={handleSidebarScroll}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${active ? "is-active" : ""}`}
                onClick={handleNavClick}
              >
                <Icon size={17} strokeWidth={1.9} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-identity">
            <span className="admin-name">{displayName}</span>
            {typeof user?.email === "string" && user.email !== displayName && (
              <span className="admin-email">{user.email}</span>
            )}
          </div>
          <button
            type="button"
            className="button-secondary button-logout"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
          >
            <LogOut size={15} />
            <span>{loggingOut ? "Saliendo..." : "Cerrar sesión"}</span>
          </button>
        </div>
      </aside>

      <div className={`workspace-main ${fixedHeight ? "is-fixed-viewport" : ""}`}>
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button mobile-only"
              aria-label="Abrir menú"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} />
            </button>
            <div className="topbar-heading">
              <div className="breadcrumb">
                <span>Administración</span>
                <span aria-hidden="true">/</span>
                <span>{title}</span>
              </div>
              <h1>{title}</h1>
            </div>
          </div>
          {actions && <div className="topbar-actions">{actions}</div>}
        </header>

        <main className={`workspace-content ${fixedHeight ? "is-fixed-viewport" : ""}`}>
          <PreviewCookieBanner />
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}
