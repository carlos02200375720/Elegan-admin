"use client";
import { X } from "lucide-react";
import { ORDER_STATUSES } from "@/lib/admin-api";
import type { Order, OrderItem, OrderStatus } from "@/lib/admin-api";
import type { ExtractedOrderDelivery } from "@/lib/order-delivery";
import type { ExtractedOrderItem } from "@/lib/order-item-details";
import { getAvailableOrderStatuses } from "@/lib/order-formatters";
import { DatosEntregaOrden } from "./DatosEntregaOrden";
import { ResumenPagoCampos } from "./ResumenPagoCampos";
import { ComprobanteTransferenciaOrden } from "./ComprobanteTransferenciaOrden";
import { ArticulosOrden } from "./ArticulosOrden";
type Props = { selectedOrder: Order; selectedDelivery: ExtractedOrderDelivery; selectedItems: Array<{ raw: OrderItem; extracted: ExtractedOrderItem }>; selectedTotalUnits: number; proofImageUrl: string; busyId: string; copiedDelivery: boolean; onClose: () => void; onCopyDelivery: () => void | Promise<void>; onStatusChange: (order: Order, status: OrderStatus) => void | Promise<void>; onTransferReview: (order: Order, approved: boolean) => void | Promise<void> };
export function DetalleOrden({ selectedOrder, selectedDelivery, selectedItems, selectedTotalUnits, proofImageUrl, busyId, copiedDelivery, onClose, onCopyDelivery, onStatusChange, onTransferReview }: Props) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Detalle de orden ${selectedOrder.id}`}>
      <div className="drawer-panel">
        <div className="drawer-head">
                        <h2>
                          Orden #{selectedOrder.orderNumber || selectedOrder.id.slice(0, 8)}
                        </h2>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Cerrar detalle"
                          onClick={() => onClose()}
                        >
                          <X size={18} />
                        </button>
                      </div>
          
                      <div className="order-detail-box">
        <div className="order-detail-box">
          <DatosEntregaOrden delivery={selectedDelivery} copied={copiedDelivery} onCopy={onCopyDelivery} />
          <section className="order-detail-section">
            <div className="order-detail-section-head"><h3 className="order-detail-section-title">Resumen y pago</h3></div>
            <ResumenPagoCampos order={selectedOrder} />
            <ComprobanteTransferenciaOrden order={selectedOrder} proofImageUrl={proofImageUrl} busyId={busyId} onTransferReview={onTransferReview} onStatusChange={onStatusChange} />
          </section>
        </div>
        <label className="field">
                        Actualizar estado
                        <select
                          value={
                            ORDER_STATUSES.some((s) => s.value === selectedOrder.status)
                              ? selectedOrder.status
                              : ""
                          }
                          disabled={busyId === selectedOrder.id}
                          onChange={(e) => {
                            const next = e.target.value as OrderStatus;
                            if (next) void onStatusChange(selectedOrder, next);
                          }}
                        >
                          {!ORDER_STATUSES.some((s) => s.value === selectedOrder.status) && (
                            <option value="" disabled>
                              Estado actual: {selectedOrder.status}
                            </option>
                          )}
                          {getAvailableOrderStatuses(selectedOrder).map((status) => {
                            const st = ORDER_STATUSES.find((item) => item.value === status)!;
                            return (
                              <option key={st.value} value={st.value}>
                                {st.label}
                              </option>
                            );
                          })}
                        </select>
                      </label>
        <ArticulosOrden items={selectedItems} totalUnits={selectedTotalUnits} />
      </div>
    </div>
  );
}
