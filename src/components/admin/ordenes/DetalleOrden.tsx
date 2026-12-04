"use client";

import { Check, Copy, ExternalLink, X } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import { ORDER_STATUSES } from "@/lib/admin-api";
import type { Order, OrderItem, OrderStatus } from "@/lib/admin-api";
import type { ExtractedOrderDelivery } from "@/lib/order-delivery";
import type { ExtractedOrderItem } from "@/lib/order-item-details";
import { getStatusInfo, getAvailableOrderStatuses, formatDop, formatDateTime, formatPaymentMethod, formatPaymentStatus } from "@/lib/order-formatters";

type Props = {
  selectedOrder: Order;
  selectedDelivery: ExtractedOrderDelivery;
  selectedItems: Array<{ raw: OrderItem; extracted: ExtractedOrderItem }>;
  selectedTotalUnits: number;
  proofImageUrl: string;
  busyId: string;
  copiedDelivery: boolean;
  onClose: () => void;
  onCopyDelivery: () => void | Promise<void>;
  onStatusChange: (order: Order, status: OrderStatus) => void | Promise<void>;
  onTransferReview: (order: Order, approved: boolean) => void | Promise<void>;
};

export function DetalleOrden({
  selectedOrder,
  selectedDelivery,
  selectedItems,
  selectedTotalUnits,
  proofImageUrl,
  busyId,
  copiedDelivery,
  onClose,
  onCopyDelivery,
  onStatusChange,
  onTransferReview,
}: Props) {
  return (
  <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`Detalle de orden ${selectedOrder.id}`}
          >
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
                <section className="order-detail-section">
                  <div className="order-detail-section-head">
                    <h3 className="order-detail-section-title">Datos de entrega</h3>
                    {selectedDelivery.copyText && (
                      <button
                        type="button"
                        className="order-detail-copy-btn"
                        onClick={() => void onCopyDelivery()}
                      >
                        {copiedDelivery ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedDelivery ? "Copiado" : "Copiar datos"}</span>
                      </button>
                    )}
                  </div>
  
                  {selectedDelivery.fields.length > 0 ? (
                    <dl className="order-detail-grid">
                      {selectedDelivery.fields.map((field) => (
                        <div
                          key={field.key}
                          className={`order-detail-item ${field.wide ? "is-wide" : ""}`}
                        >
                          <dt className="order-detail-label">{field.label}</dt>
                          <dd
                            className={`order-detail-value ${field.tabular ? "tabular" : ""}`}
                          >
                            {field.href ? (
                              <a
                                href={field.href}
                                target="_blank"
                                rel="noreferrer"
                                className="order-detail-link"
                              >
                                <span>{field.value}</span>
                                <ExternalLink size={12} />
                              </a>
                            ) : (
                              field.value
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="muted-sm" style={{ margin: 0 }}>
                      No se registraron datos de entrega en esta orden.
                    </p>
                  )}
                </section>
  
                <section className="order-detail-section">
                  <div className="order-detail-section-head">
                    <h3 className="order-detail-section-title">Resumen y pago</h3>
                  </div>
  
                  <dl className="order-detail-grid">
                    <div className="order-detail-item">
                      <dt className="order-detail-label">Fecha del pedido</dt>
                      <dd className="order-detail-value tabular">
                        {formatDateTime(selectedOrder.createdAt)}
                      </dd>
                    </div>
  
                    <div className="order-detail-item">
                      <dt className="order-detail-label">Estado actual</dt>
                      <dd className="order-detail-value">
                        <span
                          className={`status-text status-${getStatusInfo(selectedOrder.status).tone}`}
                        >
                          {getStatusInfo(selectedOrder.status).label}
                        </span>
                      </dd>
                    </div>
  
                    {(selectedOrder.subtotalDOP !== undefined ||
                      selectedOrder.subtotal !== undefined ||
                      selectedOrder.subtotalDOPFormatted) && (
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Subtotal</dt>
                        <dd className="order-detail-value tabular">
                          {formatDop(
                            selectedOrder.subtotalDOP ?? selectedOrder.subtotal,
                            selectedOrder.subtotalDOPFormatted
                          )}
                        </dd>
                      </div>
                    )}
  
                    {(selectedOrder.shippingTotalDOP !== undefined ||
                      selectedOrder.shippingTotalDOPFormatted) && (
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Envío total</dt>
                        <dd className="order-detail-value tabular">
                          {formatDop(
                            selectedOrder.shippingTotalDOP,
                            selectedOrder.shippingTotalDOPFormatted
                          )}
                        </dd>
                      </div>
                    )}
  
                    {(selectedOrder.couponCode ||
                      selectedOrder.couponDiscountDOP !== undefined ||
                      selectedOrder.couponDiscountDOPFormatted) && (
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Cupón / Descuento</dt>
                        <dd className="order-detail-value tabular">
                          {[
                            selectedOrder.couponCode ? `Código ${selectedOrder.couponCode}` : "",
                            selectedOrder.couponDiscountDOP !== undefined ||
                            selectedOrder.couponDiscountDOPFormatted
                              ? `-${formatDop(
                                  selectedOrder.couponDiscountDOP,
                                  selectedOrder.couponDiscountDOPFormatted
                                )}`
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </dd>
                      </div>
                    )}
  
                    <div className="order-detail-item">
                      <dt className="order-detail-label">Total del pedido</dt>
                      <dd className="order-detail-value tabular" style={{ fontWeight: 700 }}>
                        {formatDop(
                          selectedOrder.totalDOP ?? selectedOrder.total,
                          selectedOrder.totalDOPFormatted ?? selectedOrder.totalFormatted
                        )}
                      </dd>
                    </div>
  
                    {selectedOrder.paymentMethod && (
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Método de pago</dt>
                        <dd className="order-detail-value">
                          {formatPaymentMethod(selectedOrder.paymentMethod)}
                        </dd>
                      </div>
                    )}
  
                    {selectedOrder.paymentStatus && (
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Estado del pago</dt>
                        <dd className="order-detail-value">
                          {formatPaymentStatus(selectedOrder.paymentStatus)}
                        </dd>
                      </div>
                    )}
  
                    {selectedOrder.bankAccount && (
                      <div className="order-detail-item is-wide">
                        <dt className="order-detail-label">Cuenta elegida</dt>
                        <dd className="order-detail-value tabular">
                          {[
                            selectedOrder.bankAccount.bankName,
                            selectedOrder.bankAccount.accountType,
                            selectedOrder.bankAccount.accountNumber,
                            selectedOrder.bankAccount.holderName,
                            selectedOrder.bankAccount.holderDocument,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </dd>
                      </div>
                    )}
  
                    {selectedOrder.paymentMethod === "cash_on_delivery" && (
                      <div className="order-detail-item is-wide">
                        <dt className="order-detail-label">Condiciones de contra entrega</dt>
                        <dd className="order-detail-value">
                          {selectedOrder.cashOnDeliveryAccepted
                            ? "Aceptadas por el cliente"
                            : "No aceptadas"}
                        </dd>
                      </div>
                    )}
  
                    {typeof selectedOrder.paymentReviewNote === "string" &&
                      selectedOrder.paymentReviewNote && (
                        <div className="order-detail-item is-wide">
                          <dt className="order-detail-label">Nota de revisión</dt>
                          <dd className="order-detail-value">
                            {selectedOrder.paymentReviewNote}
                          </dd>
                        </div>
                      )}
                  </dl>
  
                  {selectedOrder.paymentProofObjectName && (
                    <div className="order-detail-item is-wide">
                      <span className="order-detail-label">Comprobante de transferencia</span>
                      {proofImageUrl ? (
                        <>
                          <div>
                            <a
                              href={proofImageUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="order-detail-link"
                            >
                              <span>Abrir imagen original</span>
                              <ExternalLink size={12} />
                            </a>
                          </div>
                          <a href={proofImageUrl} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={proofImageUrl}
                              alt="Comprobante de transferencia del pedido"
                              style={{
                                display: "block",
                                maxWidth: "100%",
                                maxHeight: 360,
                                objectFit: "contain",
                                marginTop: 8,
                                borderRadius: 8,
                              }}
                            />
                          </a>
                        </>
                      ) : (
                        <p className="muted-sm" style={{ margin: 0 }}>
                          Cargando comprobante...
                        </p>
                      )}
                    </div>
                  )}
  
                  {selectedOrder.paymentMethod === "bank_transfer" &&
                    selectedOrder.paymentStatus === "proof_submitted" &&
                    selectedOrder.status !== "cancelado" && (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button-primary"
                          disabled={busyId === selectedOrder.id}
                          onClick={() => void onTransferReview(selectedOrder, true)}
                        >
                          Confirmar transferencia
                        </button>
                        <button
                          type="button"
                          className="button-danger"
                          disabled={busyId === selectedOrder.id}
                          onClick={() => void onTransferReview(selectedOrder, false)}
                        >
                          Rechazar comprobante
                        </button>
                      </div>
                    )}
  
                  {selectedOrder.paymentMethod === "bank_transfer" &&
                    selectedOrder.paymentStatus !== "verified" &&
                    selectedOrder.status !== "cancelado" && (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="button-danger"
                          disabled={busyId === selectedOrder.id}
                          onClick={() => void onStatusChange(selectedOrder, "cancelado")}
                        >
                          Cancelar pedido y liberar inventario
                        </button>
                      </div>
                    )}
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
  
              <div>
                <div className="order-items-head">
                  <h3 style={{ margin: 0, fontSize: 15 }}>Artículos</h3>
                  {selectedItems.length > 0 && (
                    <span className="panel-meta tabular">
                      {selectedTotalUnits}{" "}
                      {selectedTotalUnits === 1 ? "unidad" : "unidades"}
                    </span>
                  )}
                </div>
                {selectedItems.length > 0 ? (
                  <div className="data-list">
                    {selectedItems.map(({ raw, extracted }, idx) => (
                      <div
                        className="data-row order-item-card"
                        key={`${extracted.productId || idx}-${idx}`}
                      >
                        <div className="order-item-head">
                          {extracted.imageUrl ? (
                            <a
                              href={extracted.imageUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="order-item-thumb-link"
                              title="Ver foto del producto"
                            >
                              <SafeImage
                                src={extracted.imageUrl}
                                alt={extracted.title}
                                className="order-item-thumb"
                                fallbackLabel="Sin foto"
                              />
                            </a>
                          ) : (
                            <SafeImage
                              alt={extracted.title}
                              className="order-item-thumb"
                              fallbackLabel="Sin foto"
                            />
                          )}
  
                          <div className="order-item-summary">
                            <div className="order-item-title">{extracted.title}</div>
                            <div className="order-item-sub">
                              <span className="order-item-qty tabular">
                                Cant: {extracted.quantity}
                              </span>
                              {extracted.sku && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="mono tabular">SKU: {extracted.sku}</span>
                                </>
                              )}
                              {extracted.unitPrice !== undefined && extracted.quantity > 1 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular">
                                    {formatDop(extracted.unitPrice, raw.priceFormatted)} c/u
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
  
                          <div className="order-item-pricing tabular">
                            {(extracted.lineTotal !== undefined ||
                              extracted.unitPrice !== undefined ||
                              raw.priceFormatted) && (
                              <div style={{ fontWeight: 600 }}>
                                {formatDop(
                                  extracted.lineTotal ?? extracted.unitPrice,
                                  raw.priceFormatted
                                )}
                              </div>
                            )}
                            {(extracted.shippingPrice !== undefined ||
                              raw.shippingPriceFormatted) && (
                              <div className="muted-sm">
                                Envío:{" "}
                                {formatDop(
                                  extracted.shippingPrice,
                                  raw.shippingPriceFormatted
                                )}
                              </div>
                            )}
                            {extracted.discountAmount !== undefined &&
                              extracted.discountAmount > 0 && (
                                <div className="muted-sm">
                                  Desc.: -{formatDop(extracted.discountAmount)}
                                </div>
                              )}
                          </div>
                        </div>
  
                        {extracted.details.length > 0 && (
                          <dl className="order-item-details">
                            {extracted.details.map((detail) => (
                              <div
                                key={detail.key}
                                className={`order-detail-item ${detail.wide ? "is-wide" : ""}`}
                              >
                                <dt className="order-detail-label">{detail.label}</dt>
                                <dd
                                  className={`order-detail-value ${detail.tabular ? "tabular" : ""}`}
                                >
                                  {detail.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No hay desglose de artículos en esta orden.</p>
                )}
              </div>
            </div>
          </div>
  );
}
