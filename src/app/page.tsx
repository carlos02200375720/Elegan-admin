"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import {
  Announcement,
  BestSellingProduct,
  CartSummary,
  BestSellersSummary,
  getBestSellersSummary,
  Category,
  listAnnouncements,
  getCartSummary,
  listCategories,
  listMessages,
  listOrders,
  listProducts,
  MessageThread,
  Order,
  ORDER_STATUSES,
  Product,
} from "@/lib/admin-api";
import { subscribeRealtime } from "@/lib/realtime-events";
import { formatCurrencyDOP } from "@/lib/currency";
import { extractOrderItemDetails, isSafeMediaUrl } from "@/lib/order-item-details";
import { ActiveUsersCard } from "@/components/ActiveUsersCard";
import { SafeImage } from "@/components/SafeImage";

function normalizeProductLookupKey(value?: string): string {
  return (value ?? "").trim().toLowerCase();
}

function pickFirstSafeImage(candidates: Array<string | undefined>): string {
  for (const candidate of candidates) {
    if (isSafeMediaUrl(candidate)) {
      return candidate!.trim();
    }
  }
  return "";
}

function getCatalogProductImage(product?: Product): string {
  if (!product) return "";
  return pickFirstSafeImage([
    product.imageUrl,
    ...(Array.isArray(product.images) ? product.images : []),
  ]);
}

function getOrderStatusMeta(status: string) {
  const found = ORDER_STATUSES.find((item) => item.value === status);
  return found ?? { value: status, label: status || "Sin estado", tone: "muted" };
}

export default function HomePage() {
  const { token, handleUnauthorized } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [cartSummary, setCartSummary] = useState<CartSummary | null>(null);
  const [bestSellers, setBestSellers] = useState<BestSellersSummary | null>(null);
  const [bestSellersLimit, setBestSellersLimit] = useState("5");
  const [bestSellersStartDate, setBestSellersStartDate] = useState("");
  const [bestSellersEndDate, setBestSellersEndDate] = useState("");
  const [appliedBestSellersFilters, setAppliedBestSellersFilters] = useState({
    limit: "5",
    startDate: "",
    endDate: "",
  });
  const [bestSellersLoading, setBestSellersLoading] = useState(false);
  const [bestSellersError, setBestSellersError] = useState("");
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const results = await Promise.allSettled([
        listProducts(token, handleUnauthorized),
        listCategories(token, handleUnauthorized),
        listAnnouncements(token, handleUnauthorized),
        listOrders(token, handleUnauthorized),
        listMessages(token, undefined, handleUnauthorized),
      ]);

      if (results[0].status === "fulfilled") setProducts(results[0].value);
      if (results[1].status === "fulfilled") setCategories(results[1].value);
      if (results[2].status === "fulfilled") setAnnouncements(results[2].value);
      if (results[3].status === "fulfilled") setOrders(results[3].value.items);
      if (results[4].status === "fulfilled") setThreads(results[4].value);

      const firstError = results.find((r) => r.status === "rejected");
      if (firstError && firstError.status === "rejected") {
        setError(
          firstError.reason instanceof Error
            ? firstError.reason.message
            : "Algunos módulos no respondieron."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const refreshCartSummary = useCallback(async () => {
    if (!token) return;
    try {
      setCartSummary(await getCartSummary(token, handleUnauthorized));
    } catch {
      setCartSummary(null);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    void refreshCartSummary();
    return subscribeRealtime(["cart"], () => void refreshCartSummary());
  }, [refreshCartSummary]);

  useEffect(() => subscribeRealtime(["products", "store_categories", "announcements", "orders", "supportMessages"], () => void loadOverview()), [loadOverview]);


  const refreshBestSellers = useCallback(async () => {
    if (!token) return;
    setBestSellersLoading(true);
    setBestSellersError("");
    try {
      setBestSellers(await getBestSellersSummary(
        token,
        {
          limit: Number(appliedBestSellersFilters.limit),
          startDate: appliedBestSellersFilters.startDate || undefined,
          endDate: appliedBestSellersFilters.endDate || undefined,
        },
        handleUnauthorized
      ));
    } catch (err) {
      setBestSellersError(err instanceof Error ? err.message : "No se pudo cargar el ranking.");
    } finally {
      setBestSellersLoading(false);
    }
  }, [token, handleUnauthorized, appliedBestSellersFilters]);

  useEffect(() => {
    void refreshBestSellers();
    return subscribeRealtime(["orders"], () => void refreshBestSellers());
  }, [refreshBestSellers]);

  const publishedProducts = products.filter((p) => p.isActive).length;
  const activeCategories = categories.filter((c) => c.isActive).length;
  const activeAnnouncements = announcements.filter((a) => a.isActive).length;
  const openOrders = orders.filter(
    (o) => o.status !== "entregado" && o.status !== "cancelado"
  ).length;

  const productImagesLookup = useMemo(() => {
    const byId = new Map<string, string>();
    const byName = new Map<string, string>();

    for (const product of products) {
      const imageUrl = getCatalogProductImage(product);
      if (!imageUrl) continue;
      const idKey = product.id.trim();
      const nameKey = normalizeProductLookupKey(product.name);
      if (idKey && !byId.has(idKey)) byId.set(idKey, imageUrl);
      if (nameKey && !byName.has(nameKey)) byName.set(nameKey, imageUrl);
    }

    for (const order of orders) {
      if (!Array.isArray(order.items)) continue;
      for (const rawItem of order.items) {
        const extracted = extractOrderItemDetails(rawItem);
        if (!extracted.imageUrl) continue;
        const idKey = extracted.productId.trim();
        const nameKey = normalizeProductLookupKey(extracted.title);
        if (idKey && !byId.has(idKey)) byId.set(idKey, extracted.imageUrl);
        if (nameKey && !byName.has(nameKey)) byName.set(nameKey, extracted.imageUrl);
      }
    }

    return { byId, byName };
  }, [products, orders]);

  const resolveBestSellerImage = useCallback(
    (product: BestSellingProduct): string => {
      const directImage = pickFirstSafeImage([
        product.imageUrl,
        product.image_url,
        product.thumbnailUrl,
        product.thumbnail,
        ...(Array.isArray(product.images) ? product.images : []),
      ]);
      if (directImage) return directImage;

      const idKey = (product.productId ?? "").trim();
      if (idKey) {
        const matchedById = productImagesLookup.byId.get(idKey);
        if (matchedById) return matchedById;
      }

      const nameKey = normalizeProductLookupKey(product.name);
      if (nameKey) {
        const matchedByName = productImagesLookup.byName.get(nameKey);
        if (matchedByName) return matchedByName;
      }

      return "";
    },
    [productImagesLookup]
  );

  return (
    <AdminShell
      title="Resumen"
      actions={
        <button
          type="button"
          className="button-secondary"
          disabled={loading}
          onClick={() => void loadOverview()}
        >
          <RefreshCw size={14} />
          <span>{loading ? "Actualizando..." : "Actualizar"}</span>
        </button>
      }
    >
      {error && (
        <p className="message error" role="alert">
          {error}
        </p>
      )}

      <ActiveUsersCard orders={orders} threads={threads} />

      <section className="kpi-grid" aria-label="Conteos actuales">
        <Link href="/productos" className="kpi-card">
          <span className="kpi-label">Productos</span>
          <span className="kpi-value tabular">{loading ? "—" : products.length}</span>
          <span className="kpi-sub tabular">{publishedProducts} publicados</span>
        </Link>
        <Link href="/categorias" className="kpi-card">
          <span className="kpi-label">Categorías</span>
          <span className="kpi-value tabular">{loading ? "—" : categories.length}</span>
          <span className="kpi-sub tabular">{activeCategories} publicadas</span>
        </Link>
        <Link href="/anuncios" className="kpi-card">
          <span className="kpi-label">Anuncios</span>
          <span className="kpi-value tabular">{loading ? "—" : announcements.length}</span>
          <span className="kpi-sub tabular">{activeAnnouncements} activos</span>
        </Link>
        <Link href="/ordenes" className="kpi-card">
          <span className="kpi-label">Órdenes</span>
          <span className="kpi-value tabular">{loading ? "—" : orders.length}</span>
          <span className="kpi-sub tabular">{openOrders} en curso</span>
        </Link>
        <div className="kpi-card" aria-label="Productos añadidos a carritos">
          <span className="kpi-label">Productos en carritos</span>
          <span className="kpi-value tabular">{cartSummary ? cartSummary.totalUnits.toLocaleString("es-DO") : "—"}</span>
          <span className="kpi-sub tabular">
            {cartSummary
              ? `${cartSummary.uniqueProducts.toLocaleString("es-DO")} productos diferentes · ${cartSummary.customersWithCart.toLocaleString("es-DO")} clientes`
              : "Unidades en todos los carritos"}
          </span>
        </div>
        <Link href="/mensajes" className="kpi-card">
          <span className="kpi-label">Conversaciones</span>
          <span className="kpi-value tabular">{loading ? "—" : threads.length}</span>
          <span className="kpi-sub">Mensajes de clientes</span>
        </Link>
      </section>


      <section className="panel" aria-label="Productos más vendidos">
        <div className="panel-header">
          <h2>Productos más vendidos</h2>
          <span className="panel-meta">
            {appliedBestSellersFilters.startDate || appliedBestSellersFilters.endDate
              ? `${appliedBestSellersFilters.startDate || "Desde el inicio"} — ${appliedBestSellersFilters.endDate || "Hasta hoy"}`
              : "Histórico"}
          </span>
        </div>

        <div className="filters-row" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end", marginBottom: 18 }}>
          <label className="field" style={{ minWidth: 150 }}>
            <span>Cantidad de productos</span>
            <select
              value={bestSellersLimit}
              onChange={(event) => setBestSellersLimit(event.target.value)}
              
            >
              <option value="5">Top 5</option>
              <option value="10">Top 10</option>
              <option value="20">Top 20</option>
              <option value="50">Top 50</option>
              <option value="100">Top 100</option>
            </select>
          </label>
          <label className="field">
            <span>Desde</span>
            <input
              type="date"
              value={bestSellersStartDate}
              onChange={(event) => setBestSellersStartDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Hasta</span>
            <input
              type="date"
              value={bestSellersEndDate}
              min={bestSellersStartDate || undefined}
              onChange={(event) => setBestSellersEndDate(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="button-primary"
            onClick={() => setAppliedBestSellersFilters({
              limit: bestSellersLimit,
              startDate: bestSellersStartDate,
              endDate: bestSellersEndDate,
            })}
            disabled={bestSellersLoading || Boolean(bestSellersStartDate && bestSellersEndDate && bestSellersStartDate > bestSellersEndDate)}
          >
            {bestSellersLoading ? "Consultando..." : "Aplicar filtros"}
          </button>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setBestSellersLimit("5");
              setBestSellersStartDate("");
              setBestSellersEndDate("");
              setAppliedBestSellersFilters({ limit: "5", startDate: "", endDate: "" });
            }}
            disabled={bestSellersLoading}
          >
            Limpiar
          </button>
        </div>

        {bestSellersError && <p className="message error" role="alert">{bestSellersError}</p>}
        {bestSellersLoading && !bestSellers ? (
          <p className="muted">Cargando ranking...</p>
        ) : !bestSellers ? (
          <p className="muted">No se pudo cargar el resumen de ventas.</p>
        ) : bestSellers.topProducts.length === 0 ? (
          <div className="empty-state">
            <p className="muted">No hay ventas válidas en el período seleccionado.</p>
          </div>
        ) : (
          <>
            <div className="kpi-sub tabular" style={{ marginBottom: 14 }}>
              {bestSellers.unitsSold.toLocaleString("es-DO")} unidades vendidas · {bestSellers.ordersCount.toLocaleString("es-DO")} pedidos válidos · {formatCurrencyDOP(bestSellers.productValue)} en productos
            </div>
            <div className="data-list">
              {bestSellers.topProducts.map((product, index) => {
                const productImageUrl = resolveBestSellerImage(product);
                return (
                  <div className="data-row" key={product.productId || product.name}>
                    <div className="row-main">
                      <SafeImage src={productImageUrl} alt={product.name} />
                      <div className="row-info">
                        <h3 className="row-title">{index + 1}. {product.name}</h3>
                        <div className="row-meta">
                          <span>{product.unitsSold.toLocaleString("es-DO")} unidades</span>
                          <span aria-hidden="true">·</span>
                          <span>{product.ordersCount.toLocaleString("es-DO")} pedidos</span>
                        </div>
                      </div>
                    </div>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {formatCurrencyDOP(product.productValue)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <section className="overview-split">
        <div className="panel">
          <div className="panel-header">
            <h2>Órdenes recientes</h2>
            <Link href="/ordenes" className="panel-meta">
              Ver todas →
            </Link>
          </div>
          {loading ? (
            <div style={{ paddingTop: 16 }}>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          ) : orders.length === 0 ? (
            <div className="empty-state">
              <p className="muted">No hay órdenes registradas todavía.</p>
            </div>
          ) : (
            <div className="data-list">
              {orders.slice(0, 5).map((order) => {
                const statusMeta = getOrderStatusMeta(order.status);
                return (
                  <div className="data-row" key={order.id}>
                    <div className="row-info">
                      <h3 className="row-title">
                        {order.customerName || order.customerEmail || `Orden #${order.id.slice(0, 8)}`}
                      </h3>
                      <div className="row-meta">
                        <span className="mono tabular">#{order.orderNumber || order.id.slice(0, 8)}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`status-text status-${statusMeta.tone}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>
                    {(order.total ?? order.totalDOP) !== undefined && (
                      <span className="tabular" style={{ fontWeight: 600 }}>
                        {formatCurrencyDOP(order.total ?? order.totalDOP)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2>Mensajes recientes</h2>
            <Link href="/mensajes" className="panel-meta">
              Abrir bandeja →
            </Link>
          </div>
          {loading ? (
            <div style={{ paddingTop: 16 }}>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          ) : threads.length === 0 ? (
            <div className="empty-state">
              <p className="muted">No hay conversaciones de clientes todavía.</p>
            </div>
          ) : (
            <div className="data-list">
              {threads.slice(0, 5).map((thread) => (
                <div className="data-row" key={thread.userId}>
                  <div className="row-info">
                    <h3 className="row-title">{thread.userName}</h3>
                    <div className="row-meta">
                      <span>{thread.lastText || "Sin contenido"}</span>
                    </div>
                  </div>
                  <Link href={`/mensajes?user_id=${encodeURIComponent(thread.userId)}`} className="button-secondary">
                    Responder
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section aria-label="Módulos administrativos">
        <div className="module-links">
          <Link href="/productos" className="module-card">
            <div className="module-card-head">
              <span>Productos</span>
              <ArrowRight size={15} />
            </div>
            <p>Crea, edita, publica o elimina productos y su multimedia.</p>
          </Link>
          <Link href="/categorias" className="module-card">
            <div className="module-card-head">
              <span>Categorías</span>
              <ArrowRight size={15} />
            </div>
            <p>Organiza las categorías, imágenes y orden en la tienda móvil.</p>
          </Link>
          <Link href="/anuncios" className="module-card">
            <div className="module-card-head">
              <span>Anuncios y banners</span>
              <ArrowRight size={15} />
            </div>
            <p>Publica promociones, etiquetas, descuentos y banners.</p>
          </Link>
          <Link href="/ordenes" className="module-card">
            <div className="module-card-head">
              <span>Órdenes</span>
              <ArrowRight size={15} />
            </div>
            <p>Consulta pedidos de clientes y actualiza su estado de entrega.</p>
          </Link>
          <Link href="/mensajes" className="module-card">
            <div className="module-card-head">
              <span>Mensajes</span>
              <ArrowRight size={15} />
            </div>
            <p>Revisa consultas de clientes y envía respuestas directas.</p>
          </Link>
          <Link href="/perfil" className="module-card">
            <div className="module-card-head">
              <span>Perfil administrativo</span>
              <ArrowRight size={15} />
            </div>
            <p>Consulta y actualiza los datos de la cuenta administrativa.</p>
          </Link>
        </div>
      </section>
    </AdminShell>
  );
}
