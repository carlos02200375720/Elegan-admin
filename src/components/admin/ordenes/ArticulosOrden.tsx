"use client";
import { SafeImage } from "@/components/SafeImage";
import type { OrderItem } from "@/lib/admin-api";
import type { ExtractedOrderItem } from "@/lib/order-item-details";
import { formatDop } from "@/lib/order-formatters";
type Props = { items: Array<{ raw: OrderItem; extracted: ExtractedOrderItem }>; totalUnits: number };
export function ArticulosOrden({ items, totalUnits }: Props) {
  return (
  <div>
                  <div className="order-items-head">
                    <h3 style={{ margin: 0, fontSize: 15 }}>Artículos</h3>
                    {items.length > 0 && (
                      <span className="panel-meta tabular">
                        {totalUnits}{" "}
                        {totalUnits === 1 ? "unidad" : "unidades"}
                      </span>
                    )}
                  </div>
                  {items.length > 0 ? (
                    <div className="data-list">
                      {items.map(({ raw, extracted }, idx) => (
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
  );
}
