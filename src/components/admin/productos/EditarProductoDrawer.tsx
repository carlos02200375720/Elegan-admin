"use client";

import type { Dispatch, RefObject, SetStateAction, FormEvent } from "react";
import type { Product, Category } from "@/lib/admin-api";
import type { ShippingMethodDraft } from "@/lib/product-form-utils";
import { PreviewCookieBanner } from "@/components/PreviewCookieBanner";
import { ToggleSwitch } from "@/components/ToggleSwitch";
import { GaleriaMultimediaProducto } from "./GaleriaMultimediaProducto";
import { ImagePlus, RotateCcw, X } from "lucide-react";

type FilePreview = { file: File; url: string };
type Props = {
  editingProduct: Product;
  categories: Category[];
  loadingDetail: boolean;
  editError: string;
  onClearError: () => void;
  editName: string; setEditName: (value: string) => void;
  editDescription: string; setEditDescription: (value: string) => void;
  editCategory: string; setEditCategory: (value: string) => void;
  editPrice: string; setEditPrice: (value: string) => void;
  editStock: string; setEditStock: (value: string) => void;
  editSizes: string; setEditSizes: (value: string) => void;
  editColors: string; setEditColors: (value: string) => void;
  editShippingMethods: ShippingMethodDraft[]; setEditShippingMethods: Dispatch<SetStateAction<ShippingMethodDraft[]>>;
  editAllowCashOnDelivery: boolean; setEditAllowCashOnDelivery: (value: boolean) => void;
  editActive: boolean; setEditActive: (value: boolean) => void;
  editExistingImages: string[]; editPhotoPreviews: FilePreview[]; originalImageCount: number;
  editPhotosInputRef: RefObject<HTMLInputElement | null>;
  restoreEditExistingImages: () => void;
  selectEditPhotos: (event: React.ChangeEvent<HTMLInputElement>) => void;
  removeEditExistingImageAt: (index: number) => void;
  removeEditNewPhotoAt: (index: number) => void;
  formatFileSize: (bytes: number) => string;
  editVideo: File | null; setEditVideo: Dispatch<SetStateAction<File | null>>;
  savingEdit: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onClose: () => void;
};

export function EditarProductoDrawer(props: Props) {
  const { editingProduct, categories, loadingDetail, editError, onClearError, editName, setEditName, editDescription, setEditDescription, editCategory, setEditCategory, editPrice, setEditPrice, editStock, setEditStock, editSizes, setEditSizes, editColors, setEditColors, editShippingMethods, setEditShippingMethods, editAllowCashOnDelivery, setEditAllowCashOnDelivery, editActive, setEditActive, editExistingImages, editPhotoPreviews, originalImageCount, editPhotosInputRef, restoreEditExistingImages, selectEditPhotos, removeEditExistingImageAt, removeEditNewPhotoAt, formatFileSize, editVideo, setEditVideo, savingEdit, onSubmit, onClose } = props;
  return (
  <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`Editar ${editingProduct.name}`}
          >
            <div className="drawer-panel">
              <div className="drawer-head">
                <h2>Detalle y edición</h2>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Cerrar panel"
                  onClick={onClose}
                >
                  <X size={18} />
                </button>
              </div>
              {editError && (
                <p className="message error" role="alert">
                  {editError}
                </p>
              )}
              <PreviewCookieBanner onResolved={() => onClearError()} />
              {loadingDetail ? (
                <p className="muted">Cargando detalle completo del producto...</p>
              ) : (
                <form className="admin-form" style={{ paddingTop: 0 }} onSubmit={onSubmit}>
                  <GaleriaMultimediaProducto
                    productName={editingProduct.name}
                    existingImages={editExistingImages}
                    newPhotos={editPhotoPreviews}
                    originalImageCount={originalImageCount}
                    saving={savingEdit}
                    inputRef={editPhotosInputRef}
                    onRestore={restoreEditExistingImages}
                    onAdd={selectEditPhotos}
                    onRemoveExisting={removeEditExistingImageAt}
                    onRemoveNew={removeEditNewPhotoAt}
                    formatFileSize={formatFileSize}
                  />
                  <div className="form-grid">
                    <label className="field field-wide">
                      Nombre
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={200}
                        required
                      />
                    </label>
                    <label className="field">
                      Categoría
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                      >
                        <option value="todo">Todo / Sin categoría</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      Estado
                      <select
                        value={editActive ? "published" : "draft"}
                        onChange={(e) => setEditActive(e.target.value === "published")}
                      >
                        <option value="draft">Borrador</option>
                        <option value="published">Publicado</option>
                      </select>
                    </label>
                    <label className="field">
                      Precio ($)
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        required
                      />
                    </label>
                    <label className="field">
                      Inventario
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={editStock}
                        onChange={(e) => setEditStock(e.target.value)}
                        required
                      />
                    </label>
                    <label className="field">
                      Tallas
                      <input
                        value={editSizes}
                        onChange={(e) => setEditSizes(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      Colores
                      <input
                        value={editColors}
                        onChange={(e) => setEditColors(e.target.value)}
                      />
                    </label>
                    <div className="field-wide">
                      <ToggleSwitch
                        checked={editAllowCashOnDelivery}
                        onChange={setEditAllowCashOnDelivery}
                        title="Pago contra entrega"
                        description="Permitir que este producto se pague al momento de la entrega."
                      />
                    </div>
                    <div className="field field-wide">
                      <strong>Métodos de envío</strong>
                      <small>El cliente podrá elegir una de estas opciones antes de comprar.</small>
                      {editShippingMethods.map((method, index) => (
                        <div className="form-grid" key={method.id} style={{ border: "1px solid #e5ddd5", borderRadius: 10, padding: 12, marginTop: 10 }}>
                          <label className="field">Método
                            <input value={method.name} required onChange={(e) => setEditShippingMethods((items) => items.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} />
                          </label>
                          <label className="field">Precio ($)
                            <input type="number" min="0" step="1" placeholder="0" value={method.price} required onChange={(e) => setEditShippingMethods((items) => items.map((item, i) => i === index ? { ...item, price: e.target.value } : item))} />
                          </label>
                          <label className="field">Tiempo de entrega
                            <input value={method.deliveryTime} required onChange={(e) => setEditShippingMethods((items) => items.map((item, i) => i === index ? { ...item, deliveryTime: e.target.value } : item))} />
                          </label>
                          <label className="field">Origen
                            <input value={method.origin} required onChange={(e) => setEditShippingMethods((items) => items.map((item, i) => i === index ? { ...item, origin: e.target.value } : item))} />
                          </label>
                          <button type="button" className="button-secondary" onClick={() => setEditShippingMethods((items) => items.filter((_, i) => i !== index))}>Eliminar método</button>
                        </div>
                      ))}
                      <button type="button" className="button-secondary" style={{ marginTop: 10 }} disabled={editShippingMethods.length >= 12} onClick={() => setEditShippingMethods((items) => [...items, { id: crypto.randomUUID(), name: "", price: "", deliveryTime: "", origin: "" }])}>Añadir método de envío</button>
                    </div>
                    <label className="field field-wide">
                      Descripción
                      <textarea
                        rows={4}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                      />
                    </label>
                    <label className="field field-wide">
                      Reemplazar video (opcional)
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={(e) => setEditVideo(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>
                  <div className="form-actions">
                    <button
                      type="submit"
                      className="button-primary"
                      disabled={savingEdit}
                    >
                      {savingEdit ? "Guardando cambios..." : "Guardar cambios"}
                    </button>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={onClose}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
  );
}
