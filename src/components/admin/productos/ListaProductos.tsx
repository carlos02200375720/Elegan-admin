"use client";

import type { Product } from "@/lib/admin-api";
import { DeleteConfirmButton } from "@/components/DeleteConfirmButton";
import { SafeImage } from "@/components/SafeImage";
import { Pencil, Search } from "lucide-react";

type ProductStatusFilter = "all" | "published" | "draft";
type Props = {
  products: Product[];
  filteredProducts: Product[];
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: ProductStatusFilter;
  onStatusFilterChange: (value: ProductStatusFilter) => void;
  onCreate: () => void;
  getCategoryLabel: (value?: string) => string;
  formatProductPrice: (value: number) => string;
  busyId: string;
  onQuickPublication: (product: Product, active: boolean) => void | Promise<void>;
  onOpenEdit: (product: Product) => void | Promise<void>;
  onDelete: (product: Product) => void | Promise<void>;
};

export function ListaProductos({
  products,
  filteredProducts,
  loading,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onCreate,
  getCategoryLabel,
  formatProductPrice,
  busyId,
  onQuickPublication,
  onOpenEdit,
  onDelete,
}: Props) {
  return (
        <section className="panel">
          <div className="panel-header">
            <h2>Todos los productos</h2>
            <span className="panel-meta tabular">{filteredProducts.length} de {products.length}</span>
          </div>
          <div className="toolbar">
            <div className="search-box">
              <Search size={15} />
              <input
                type="search"
                placeholder="Buscar por nombre o categoría..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Buscar productos"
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
              <button
                type="button"
                className={`segmented-btn ${statusFilter === "published" ? "is-active" : ""}`}
                onClick={() => onStatusFilterChange("published")}
              >
                Publicados
              </button>
              <button
                type="button"
                className={`segmented-btn ${statusFilter === "draft" ? "is-active" : ""}`}
                onClick={() => onStatusFilterChange("draft")}
              >
                Borradores
              </button>
            </div>
          </div>
          {loading ? (
            <div style={{ paddingTop: 16 }}>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="empty-state">
              <p className="muted">
                {products.length === 0
                  ? "Todavía no hay productos registrados."
                  : "Ningún producto coincide con los filtros actuales."}
              </p>
              {products.length === 0 && (
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => onCreate()}
                >
                  Crear primer producto
                </button>
              )}
            </div>
          ) : (
            <div className="data-list">
              {filteredProducts.map((product) => (
                <article className="data-row" key={product.id}>
                  <div className="row-main">
                    <SafeImage src={product.imageUrl} alt={product.name} />
                    <div className="row-info">
                      <h3 className="row-title">{product.name}</h3>
                      <div className="row-meta">
                        <span>{getCategoryLabel(product.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular">
                          {formatProductPrice(product.price ?? 0)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular">Stock: {product.stock ?? 0}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`status-text ${
                            product.isActive ? "status-success" : "status-muted"
                          }`}
                        >
                          {product.isActive ? "Publicado" : "Borrador"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="row-actions">
                    <select
                      className="inline-select"
                      aria-label={`Estado de publicación de ${product.name}`}
                      value={product.isActive ? "published" : "draft"}
                      disabled={busyId === product.id}
                      onChange={(e) =>
                        void onQuickPublication(product, e.target.value === "published")
                      }
                    >
                      <option value="draft">Borrador</option>
                      <option value="published">Publicado</option>
                    </select>
                    <button
                      type="button"
                      className="button-secondary"
                      disabled={busyId === product.id}
                      onClick={() => void onOpenEdit(product)}
                    >
                      <Pencil size={14} />
                      <span>Editar</span>
                    </button>
                    <DeleteConfirmButton
                      disabled={busyId === product.id}
                      onConfirm={() => onDelete(product)}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
  );
}
