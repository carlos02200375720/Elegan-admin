"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import {
  listOrders,
  listProducts,
  listCategories,
  getOrderProof,
  Order,
  Product,
  OrderStatus,
  updateOrderStatus,
  reviewTransferPayment,
} from "@/lib/admin-api";
import { subscribeRealtime } from "@/lib/realtime-events";
import { TablaOrdenes } from "@/components/admin/ordenes/TablaOrdenes";
import { DetalleOrden } from "@/components/admin/ordenes/DetalleOrden";
import {
  getStatusInfo,
  getOrderItems,
} from "@/lib/order-formatters";
import { extractOrderDeliveryDetails } from "@/lib/order-delivery";
import {
  extractOrderItemDetails,
  extractOrderItemProductId,
} from "@/lib/order-item-details";

export default function OrdenesPage() {
  const { token, handleUnauthorized } = useAdminAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [productsById, setProductsById] = useState<Map<string, Product>>(() => new Map());
  const [categoryNameById, setCategoryNameById] = useState<Map<string, string>>(() => new Map());
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [ordersNextCursor, setOrdersNextCursor] = useState<string | null>(null);
  const [ordersHasMore, setOrdersHasMore] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [proofImageUrl, setProofImageUrl] = useState("");
  const [copiedDelivery, setCopiedDelivery] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const [orderPage, products, categories] = await Promise.all([
        listOrders(token, handleUnauthorized),
        listProducts(token, handleUnauthorized).catch(() => [] as Product[]),
        listCategories(token, handleUnauthorized).catch(() => []),
      ]);
      setOrders(orderPage.items);
      setOrdersNextCursor(orderPage.nextCursor);
      setOrdersHasMore(orderPage.hasMore);
      const nextProducts = new Map<string, Product>();
      for (const product of products) {
        if (product?.id) nextProducts.set(product.id, product);
      }
      setProductsById(nextProducts);
      const nextCategories = new Map<string, string>();
      for (const category of categories) {
        if (category?.id && category?.name) nextCategories.set(category.id, category.name);
      }
      setCategoryNameById(nextCategories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar las órdenes.");
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  const loadMoreOrders = useCallback(async () => {
    if (!token || !ordersHasMore || !ordersNextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const page = await listOrders(token, handleUnauthorized, ordersNextCursor);
      setOrders((current) => {
        const known = new Set(current.map((order) => order.id));
        return [...current, ...page.items.filter((order) => !known.has(order.id))];
      });
      setOrdersNextCursor(page.nextCursor);
      setOrdersHasMore(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar más órdenes.");
    } finally {
      setLoadingMore(false);
    }
  }, [token, handleUnauthorized, ordersHasMore, ordersNextCursor, loadingMore]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => subscribeRealtime(["orders", "products", "store_categories"], () => void loadOrders()), [loadOrders]);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setProofImageUrl("");
    if (!selectedOrder?.paymentProofObjectName || !token) return;
    getOrderProof(selectedOrder.id, token, handleUnauthorized)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setProofImageUrl(objectUrl);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "No se pudo cargar el comprobante.");
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedOrder?.id, selectedOrder?.paymentProofObjectName, token, handleUnauthorized]);

  async function handleStatusChange(order: Order, nextStatus: OrderStatus) {
    if (!token) return;
    setBusyId(order.id);
    setError("");
    setNotice("");
    try {
      const updatedOrder = await updateOrderStatus(
        order.id,
        nextStatus,
        token,
        handleUnauthorized
      );
      const confirmedStatus = updatedOrder.status || nextStatus;
      setOrders((current) =>
        current.map((entry) =>
          entry.id === order.id ? { ...entry, ...updatedOrder, status: confirmedStatus } : entry
        )
      );
      setSelectedOrder((current) =>
        current?.id === order.id
          ? { ...current, ...updatedOrder, status: confirmedStatus }
          : current
      );
      const label = getStatusInfo(confirmedStatus).label;
      setNotice(`Orden #${order.orderNumber || order.id.slice(0, 8)}: ${label}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el estado de la orden."
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleTransferReview(order: Order, approved: boolean) {
    if (!token) return;
    const note = approved ? "" : window.prompt("Motivo del rechazo (opcional):") || "";
    setBusyId(order.id);
    setError("");
    setNotice("");
    try {
      await reviewTransferPayment(order.id, approved, note, token, handleUnauthorized);
      setNotice(approved ? "Transferencia verificada. Ya puedes preparar el despacho." : "Comprobante rechazado. El cliente puede enviar otro comprobante.");
      await loadOrders();
      setSelectedOrder(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo revisar el comprobante.");
    } finally {
      setBusyId("");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        (order.orderNumber ?? "").toLowerCase().includes(q) ||
        (order.customerName ?? "").toLowerCase().includes(q) ||
        (order.customerEmail ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const selectedDelivery = useMemo(
    () => (selectedOrder ? extractOrderDeliveryDetails(selectedOrder) : null),
    [selectedOrder]
  );

  const selectedItems = useMemo(() => {
    if (!selectedOrder) return [];
    return getOrderItems(selectedOrder).map((item) => {
      const productId = extractOrderItemProductId(item);
      const fallbackProduct = productId ? productsById.get(productId) : undefined;
      return {
        raw: item,
        extracted: extractOrderItemDetails(item, fallbackProduct, categoryNameById),
      };
    });
  }, [selectedOrder, productsById, categoryNameById]);

  const selectedTotalUnits = useMemo(
    () => selectedItems.reduce((sum, entry) => sum + (entry.extracted.quantity || 1), 0),
    [selectedItems]
  );

  useEffect(() => {
    setCopiedDelivery(false);
  }, [selectedOrder?.id]);

  async function handleCopyDelivery() {
    if (!selectedDelivery?.copyText) return;
    try {
      await navigator.clipboard.writeText(selectedDelivery.copyText);
      setCopiedDelivery(true);
      window.setTimeout(() => setCopiedDelivery(false), 2000);
    } catch {
      // Ignorar si el navegador bloquea el portapapeles
    }
  }

  return (
    <AdminShell
      title="Órdenes"
      subtitle="Consulta los pedidos realizados por los clientes y actualiza su estado de seguimiento."
      actions={
        <button
          type="button"
          className="button-secondary"
          disabled={loading}
          onClick={() => void loadOrders()}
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
      {notice && (
        <p className="message success" role="status">
          {notice}
        </p>
      )}

      <TablaOrdenes
        orders={orders}
        filtered={filtered}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        busyId={busyId}
        onStatusChange={handleStatusChange}
        onSelectOrder={setSelectedOrder}
        ordersHasMore={ordersHasMore}
        loadingMore={loadingMore}
        onLoadMore={() => void loadMoreOrders()}
      />

      {selectedOrder && selectedDelivery && (
        <DetalleOrden
          selectedOrder={selectedOrder}
          selectedDelivery={selectedDelivery}
          selectedItems={selectedItems}
          selectedTotalUnits={selectedTotalUnits}
          proofImageUrl={proofImageUrl}
          busyId={busyId}
          copiedDelivery={copiedDelivery}
          onClose={() => setSelectedOrder(null)}
          onCopyDelivery={handleCopyDelivery}
          onStatusChange={handleStatusChange}
          onTransferReview={handleTransferReview}
        />
      )}
    </AdminShell>
  );
}
