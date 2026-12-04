"use client";
import { ExternalLink } from "lucide-react";
import type { Order, OrderStatus } from "@/lib/admin-api";
type Props = { order: Order; proofImageUrl: string; busyId: string; onTransferReview: (order: Order, approved: boolean) => void | Promise<void>; onStatusChange: (order: Order, status: OrderStatus) => void | Promise<void> };
export function ComprobanteTransferenciaOrden({ order, proofImageUrl, busyId, onTransferReview, onStatusChange }: Props) {
  const selectedOrder = order;
  return (
    <>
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
    </>
  );
}
