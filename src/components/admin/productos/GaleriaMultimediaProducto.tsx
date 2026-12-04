"use client";

import type { ChangeEvent, RefObject } from "react";
import { ImagePlus, RotateCcw, X } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";

type FilePreview = { file: File; url: string };
type Props = {
  productName: string;
  existingImages: string[];
  newPhotos: FilePreview[];
  originalImageCount: number;
  saving: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onRestore: () => void;
  onAdd: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveExisting: (index: number) => void;
  onRemoveNew: (index: number) => void;
  formatFileSize: (bytes: number) => string;
};

export function GaleriaMultimediaProducto({ productName, existingImages, newPhotos, originalImageCount, saving, inputRef, onRestore, onAdd, onRemoveExisting, onRemoveNew, formatFileSize }: Props) {
  return (
  <div className="media-manager">
                    <div className="media-manager-head">
                      <div className="media-manager-title">
                        <strong>Imágenes del producto</strong>
                        <small className="muted-sm tabular">
                          {existingImages.length + newPhotos.length} imagen(es) en total
                          {newPhotos.length > 0
                            ? ` · ${existingImages.length} actual(es), ${newPhotos.length} nueva(s)`
                            : ""}
                        </small>
                      </div>
                      <div className="media-manager-actions">
                        {existingImages.length < originalImageCount && (
                          <button
                            type="button"
                            className="button-secondary"
                            disabled={saving}
                            onClick={restoreEditExistingImages}
                          >
                            <RotateCcw size={14} />
                            <span>Restaurar actuales</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="button-secondary"
                          disabled={saving}
                          onClick={() => inputRef.current?.click()}
                        >
                          <ImagePlus size={15} />
                          <span>Agregar imágenes</span>
                        </button>
                        <input
                          ref={inputRef}
                          id="edit-product-photos"
                          type="file"
                          className="sr-only-input"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          multiple
                          disabled={saving}
                          onChange={onAdd}
                        />
                      </div>
                    </div>
                    {existingImages.length === 0 && newPhotos.length === 0 ? (
                      <div className="media-empty-box">
                        Este producto no tiene imágenes. Usa &ldquo;Agregar imágenes&rdquo; para subir las que necesites.
                      </div>
                    ) : (
                      <div
                        className="media-preview-grid"
                        aria-label="Galería de imágenes del producto"
                      >
                        {existingImages.map((url, idx) => (
                          <div className="media-preview-card" key={`existing-${url}-${idx}`}>
                            <div className="media-preview-frame">
                              <SafeImage
                                src={url}
                                alt={`${productName} imagen ${idx + 1}`}
                                className="media-preview-img"
                              />
                              <button
                                type="button"
                                className="media-preview-remove"
                                title="Eliminar imagen"
                                aria-label={`Eliminar imagen actual ${idx + 1}`}
                                onClick={() => onRemoveExisting(idx)}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <div className="media-preview-caption">
                              <span className="media-preview-name">
                                {idx === 0 ? "Portada" : `Imagen ${idx + 1}`}
                              </span>
                              <span className="media-preview-meta">Actual</span>
                            </div>
                          </div>
                        ))}
                        {newPhotos.map((item, idx) => {
                          const isCover = existingImages.length === 0 && idx === 0;
                          return (
                            <div
                              className="media-preview-card"
                              key={`new-${item.file.name}-${item.file.size}-${idx}`}
                            >
                              <div className="media-preview-frame">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={item.url}
                                  alt={`Nueva imagen: ${item.file.name}`}
                                  className="media-preview-img"
                                />
                                <button
                                  type="button"
                                  className="media-preview-remove"
                                  title="Quitar imagen"
                                  aria-label={`Quitar nueva imagen ${item.file.name}`}
                                  onClick={() => onRemoveNew(idx)}
                                >
                                  <X size={14} />
                                </button>
                              </div>
                              <div className="media-preview-caption">
                                <span className="media-preview-name" title={item.file.name}>
                                  {item.file.name}
                                </span>
                                <span className="media-preview-meta tabular">
                                  {isCover ? "Portada · " : ""}
                                  Nueva · {formatFileSize(item.file.size)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <small className="muted-sm">
                      Elimina las imágenes que no quieras conservar y agrega todas las nuevas que desees. La primera imagen se mostrará como portada al guardar.
                    </small>
                  </div>
  );
}
