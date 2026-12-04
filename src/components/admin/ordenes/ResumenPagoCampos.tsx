"use client";
import type { Order } from "@/lib/admin-api";
import { getStatusInfo, formatDop, formatDateTime, formatPaymentMethod, formatPaymentStatus } from "@/lib/order-formatters";
export function ResumenPagoCampos({ order }: { order: Order }) {
  return (
  <dl className="order-detail-grid">
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Fecha del pedido</dt>
                        <dd className="order-detail-value tabular">
                          {formatDateTime(order.createdAt)}
                        </dd>
                      </div>
    
                      <div className="order-detail-item">
                        <dt className="order-detail-label">Estado actual</dt>
                        <dd className="order-detail-value">
                          <span
                            className={`status-text status-${getStatusInfo(order.status).tone}`}
                          >
                            {getStatusInfo(order.status).label}
                          </span>
                        </dd>
                      </div>
    
                      {(order.subtotalDOP !== undefined ||
                        order.subtotal !== undefined ||
                        order.subtotalDOPFormatted) && (
                        <div className="order-detail-item">
                          <dt className="order-detail-label">Subtotal</dt>
                          <dd className="order-detail-value tabular">
                            {formatDop(
                              order.subtotalDOP ?? order.subtotal,
                              order.subtotalDOPFormatted
                            )}
                          </dd>
                        </div>
                      )}
    
                      {(order.shippingTotalDOP !== undefined ||
                        order.shippingTotalDOPFormatted) && (
                        <div className="order-detail-item">
                          <dt className="order-detail-label">Envío total</dt>
                          <dd className="order-detail-value tabular">
                            {formatDop(
                              order.shippingTotalDOP,
                              order.shippingTotalDOPFormatted
                            )}
                          </dd>
                        </div>
                      )}
    
                      {(order.couponCode ||
                        order.couponDiscountDOP !== undefined ||
                        order.couponDiscountDOPFormatted) && (
                        <div className="order-detail-item">
                          <dt className="order-detail-label">Cupón / Descuento</dt>
                          <dd className="order-detail-value tabular">
                            {[
                              order.couponCode ? `Código ${order.couponCode}` : "",
                              order.couponDiscountDOP !== undefined ||
                              order.couponDiscountDOPFormatted
                                ? `-${formatDop(
                                    order.couponDiscountDOP,
                                    order.couponDiscountDOPFormatted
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
                            order.totalDOP ?? order.total,
                            order.totalDOPFormatted ?? order.totalFormatted
                          )}
                        </dd>
                      </div>
    
                      {order.paymentMethod && (
                        <div className="order-detail-item">
                          <dt className="order-detail-label">Método de pago</dt>
                          <dd className="order-detail-value">
                            {formatPaymentMethod(order.paymentMethod)}
                          </dd>
                        </div>
                      )}
    
                      {order.paymentStatus && (
                        <div className="order-detail-item">
                          <dt className="order-detail-label">Estado del pago</dt>
                          <dd className="order-detail-value">
                            {formatPaymentStatus(order.paymentStatus)}
                          </dd>
                        </div>
                      )}
    
                      {order.bankAccount && (
                        <div className="order-detail-item is-wide">
                          <dt className="order-detail-label">Cuenta elegida</dt>
                          <dd className="order-detail-value tabular">
                            {[
                              order.bankAccount.bankName,
                              order.bankAccount.accountType,
                              order.bankAccount.accountNumber,
                              order.bankAccount.holderName,
                              order.bankAccount.holderDocument,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </dd>
                        </div>
                      )}
    
                      {order.paymentMethod === "cash_on_delivery" && (
                        <div className="order-detail-item is-wide">
                          <dt className="order-detail-label">Condiciones de contra entrega</dt>
                          <dd className="order-detail-value">
                            {order.cashOnDeliveryAccepted
                              ? "Aceptadas por el cliente"
                              : "No aceptadas"}
                          </dd>
                        </div>
                      )}
    
                      {typeof order.paymentReviewNote === "string" &&
                        order.paymentReviewNote && (
                          <div className="order-detail-item is-wide">
                            <dt className="order-detail-label">Nota de revisión</dt>
                            <dd className="order-detail-value">
                              {order.paymentReviewNote}
                            </dd>
                          </div>
                        )}
                    </dl>
  );
}
