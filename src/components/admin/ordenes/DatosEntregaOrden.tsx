"use client";
import { Check, Copy, ExternalLink } from "lucide-react";
import type { ExtractedOrderDelivery } from "@/lib/order-delivery";
type Props = { delivery: ExtractedOrderDelivery; copied: boolean; onCopy: () => void | Promise<void> };
export function DatosEntregaOrden({ delivery, copied, onCopy }: Props) {
  return (
  <section className="order-detail-section">
                    <div className="order-detail-section-head">
                      <h3 className="order-detail-section-title">Datos de entrega</h3>
                      {delivery.copyText && (
                        <button
                          type="button"
                          className="order-detail-copy-btn"
                          onClick={() => void onCopy()}
                        >
                          {copied ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copied ? "Copiado" : "Copiar datos"}</span>
                        </button>
                      )}
                    </div>
    
                    {delivery.fields.length > 0 ? (
                      <dl className="order-detail-grid">
                        {delivery.fields.map((field) => (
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
  );
}
