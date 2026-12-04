"use client";

import type { ChangeEvent, FormEvent, Dispatch, SetStateAction } from "react";
import type { Category } from "@/lib/admin-api";
import type { ShippingMethodDraft } from "@/lib/product-form-utils";
import { ToggleSwitch } from "@/components/ToggleSwitch";
import { SelectorMultimediaProducto } from "./SelectorMultimediaProducto";

type FilePreview = { file: File; url: string };
type Props = {
  categories: Category[];
  name: string; setName: (value: string) => void;
  description: string; setDescription: (value: string) => void;
  category: string; setCategory: (value: string) => void;
  price: string; setPrice: (value: string) => void;
  stock: string; setStock: (value: string) => void;
  sizes: string; setSizes: (value: string) => void;
  colors: string; setColors: (value: string) => void;
  shippingMethods: ShippingMethodDraft[]; setShippingMethods: Dispatch<SetStateAction<ShippingMethodDraft[]>>;
  allowCashOnDelivery: boolean; setAllowCashOnDelivery: (value: boolean) => void;
  publication: string; setPublication: (value: string) => void;
  photos: File[]; photoPreviews: FilePreview[];
  selectPhotos: (event: ChangeEvent<HTMLInputElement>) => void;
  removePhotoAt: (index: number) => void;
  onClearPhotos: () => void;
  formatFileSize: (bytes: number) => string;
  video: File | null; videoPreviewUrl: string;
  selectVideo: (event: ChangeEvent<HTMLInputElement>) => void;
  clearVideo: () => void;
  creating: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onCancel: () => void;
};

export function FormularioNuevoProducto(props: Props) {
  const { categories, name, setName, description, setDescription, category, setCategory, price, setPrice, stock, setStock, sizes, setSizes, colors, setColors, shippingMethods, setShippingMethods, allowCashOnDelivery, setAllowCashOnDelivery, publication, setPublication, photos, photoPreviews, selectPhotos, removePhotoAt, onClearPhotos, formatFileSize, video, videoPreviewUrl, selectVideo, clearVideo, creating, onSubmit, onCancel } = props;
  return (
  <section className="panel">
            <div className="panel-header">
              <h2>Crear producto</h2>
              <span className="panel-meta">Fotografías y video opcional</span>
            </div>
            <form className="admin-form" onSubmit={onSubmit}>
              <div className="form-grid">
                <label className="field field-wide">
                  Nombre del producto
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={200}
                    required
                  />
                </label>
                <label className="field">
                  Categoría
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="todo">Todo / Sin categoría</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                        {item.isActive ? "" : " (borrador)"}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Precio ($)
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  Inventario
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  Estado inicial
                  <select
                    value={publication}
                    onChange={(e) => setPublication(e.target.value)}
                  >
                    <option value="draft">Borrador</option>
                    <option value="published">Publicado</option>
                  </select>
                </label>
                <label className="field">
                  Tallas (separadas por coma)
                  <input
                    value={sizes}
                    onChange={(e) => setSizes(e.target.value)}
                    placeholder="S, M, L, XL"
                  />
                </label>
                <label className="field">
                  Colores (separados por coma)
                  <input
                    value={colors}
                    onChange={(e) => setColors(e.target.value)}
                    placeholder="Negro, blanco, azul"
                  />
                </label>
                <div className="field-wide">
                  <ToggleSwitch
                    checked={allowCashOnDelivery}
                    onChange={setAllowCashOnDelivery}
                    title="Pago contra entrega"
                    description="Permitir que este producto se pague al momento de la entrega."
                  />
                </div>
                <div className="field field-wide">
                  <strong>Métodos de envío</strong>
                  <small>Configura las opciones que el cliente podrá elegir. Cada método incluye precio, entrega y origen.</small>
                  {shippingMethods.map((method, index) => (
                    <div className="form-grid" key={method.id} style={{ border: "1px solid #e5ddd5", borderRadius: 10, padding: 12, marginTop: 10 }}>
                      <label className="field">Método
                        <input value={method.name} required placeholder="Envío estándar" onChange={(e) => setShippingMethods((items) => items.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} />
                      </label>
                      <label className="field">Precio ($)
                        <input type="number" min="0" step="1" placeholder="0" value={method.price} required onChange={(e) => setShippingMethods((items) => items.map((item, i) => i === index ? { ...item, price: e.target.value } : item))} />
                      </label>
                      <label className="field">Tiempo de entrega
                        <input value={method.deliveryTime} required placeholder="5–7 días" onChange={(e) => setShippingMethods((items) => items.map((item, i) => i === index ? { ...item, deliveryTime: e.target.value } : item))} />
                      </label>
                      <label className="field">Origen
                        <input value={method.origin} required placeholder="Santo Domingo" onChange={(e) => setShippingMethods((items) => items.map((item, i) => i === index ? { ...item, origin: e.target.value } : item))} />
                      </label>
                      <button type="button" className="button-secondary" onClick={() => setShippingMethods((items) => items.filter((_, i) => i !== index))}>Eliminar método</button>
                    </div>
                  ))}
                  <button type="button" className="button-secondary" style={{ marginTop: 10 }} disabled={shippingMethods.length >= 12} onClick={() => setShippingMethods((items) => [...items, { id: crypto.randomUUID(), name: "", price: "", deliveryTime: "", origin: "" }])}>Añadir método de envío</button>
                </div>
                <label className="field field-wide">
                  Descripción
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </label>
                <SelectorMultimediaProducto
                photos={photos}
                photoPreviews={photoPreviews}
                onSelectPhotos={selectPhotos}
                onRemovePhotoAt={removePhotoAt}
                onClearPhotos={onClearPhotos}
                formatFileSize={formatFileSize}
                video={video}
                videoPreviewUrl={videoPreviewUrl}
                onSelectVideo={selectVideo}
                onClearVideo={clearVideo}
              />
              </div>
              <div className="form-actions">
                <button className="button-primary" type="submit" disabled={creating}>
                  {creating
                    ? "Subiendo y guardando..."
                    : publication === "published"
                      ? "Crear y publicar producto"
                      : "Guardar como borrador"}
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => onCancel}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </section>
  );
}
