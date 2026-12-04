"use client";

import { Search, RefreshCw, Eye } from "lucide-react";
import { ORDER_STATUSES } from "@/lib/admin-api";
import type { Order, OrderStatus } from "@/lib/admin-api";
import { getStatusInfo, getAvailableOrderStatuses, formatDate, formatDop } from "@/lib/order-formatters";

type Props = {
  orders: Order[];
  filtered: Order[];
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  busyId: string;
  onStatusChange: (order: Order, status: OrderStatus) => void | Promise<void>;
  onSelectOrder: (order: Order) => void;
  ordersHasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
};

export function TablaOrdenes({
  orders,
  filtered,
  loading,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  busyId,
  onStatusChange,
  onSelectOrder,
  ordersHasMore,
  loadingMore,
  onLoadMore,
}: Props) {
  return (
        <section className="panel">
          <div className="panel-header">
            <h2>Pedidos de clientes</h2>
            <span className="panel-meta tabular">
              {filtered.length} de {orders.length}
            </span>
          </div>
  
          <div className="toolbar">
            <div className="search-box">
              <Search size={15} />
              <input
                type="search"
                placeholder="Buscar por # orden, cliente o correo..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Buscar órdenes"
              />
            </div>
            <div className="segmented-control" role="tablist" aria-label="Filtrar estado">
              <button
                type="button"
                className={`segmented-btn ${statusFilter === "all" ? "is-active" : ""}`}
                onClick={() => onStatusFilterChange("all")}
              >
                Todos
              </button>
              {ORDER_STATUSES.map((st) => (
                <button
                  key={st.value}
                  type="button"
                  className={`segmented-btn ${statusFilter === st.value ? "is-active" : ""}`}
                  onClick={() => onStatusFilterChange(st.value)}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
  
          {loading ? (
            <div style={{ paddingTop: 16 }}>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <p className="muted">
                {orders.length === 0
                  ? "No hay órdenes registradas en la tienda todavía."
                  : "Ninguna orden coincide con los filtros seleccionados."}
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Orden</th>
                    <th>Cliente</th>
                    <th>Fecha</th>
                    <th>Estado actual</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((order) => {
                    const statusMeta = getStatusInfo(order.status);
                    const currentSelectValue = ORDER_STATUSES.some(
                      (s) => s.value === order.status
                    )
                      ? order.status
                      : "";
                    return (
                      <tr key={order.id}>
                        <td className="mono tabular">
                          #{order.orderNumber || order.id.slice(0, 8)}
                        </td>
                        <td>
                          <div>{order.customerName || "Cliente"}</div>
                          {order.customerEmail && (
                            <div className="muted-sm">{order.customerEmail}</div>
                          )}
                        </td>
                        <td className="tabular">{formatDate(order.createdAt)}</td>
                        <td>
                          <span className={`status-text status-${statusMeta.tone}`}>
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="text-right tabular" style={{ fontWeight: 600 }}>
                          {formatDop(order.totalDOP ?? order.total, order.totalDOPFormatted ?? order.totalFormatted)}
                        </td>
                        <td className="text-right">
                          <div className="row-actions" style={{ justifyContent: "flex-end" }}>
                            <select
                              className="inline-select"
                              aria-label={`Estado de orden ${order.orderNumber || order.id}`}
                              value={currentSelectValue}
                              disabled={busyId === order.id}
                              onChange={(e) => {
                                const next = e.target.value as OrderStatus;
                                if (next) void onStatusChange(order, next);
                              }}
                            >
                              {!currentSelectValue && (
                                <option value="" disabled>
                                  Cambiar estado...
                                </option>
                              )}
                              {getAvailableOrderStatuses(order).map((status) => {
                                const st = ORDER_STATUSES.find((item) => item.value === status)!;
                                return (
                                  <option key={st.value} value={st.value}>
                                    {st.label}
                                  </option>
                                );
                              })}
                            </select>
                            <button
                              type="button"
                              className="button-secondary"
                              onClick={() => onSelectOrder(order)}
                            >
                              <Eye size={14} />
                              <span>Ver</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {ordersHasMore && (
            <div style={{ display: "flex", justifyContent: "center", paddingTop: 16 }}>
              <button
                type="button"
                className="button-secondary"
                disabled={loadingMore || loading}
                onClick={() => void onLoadMore()}
              >
                <RefreshCw size={14} />
                <span>{loadingMore ? "Cargando..." : "Cargar más pedidos"}</span>
              </button>
            </div>
          )}
          {ordersHasMore && (
            <p className="muted-sm" style={{ textAlign: "center", marginTop: 8 }}>
              Los filtros y la búsqueda se aplican a los pedidos que ya se han cargado.
            </p>
          )}
        </section>
  );
}
