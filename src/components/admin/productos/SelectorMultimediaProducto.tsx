"use client";

import type { ChangeEvent } from "react";
import { X } from "lucide-react";

type FilePreview = { file: File; url: string };
type Props = {
  photos: File[];
  photoPreviews: FilePreview[];
  onSelectPhotos: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemovePhotoAt: (index: number) => void;
  onClearPhotos: () => void;
  formatFileSize: (bytes: number) => string;
  video: File | null;
  videoPreviewUrl: string;
  onSelectVideo: (event: ChangeEvent<HTMLInputElement>) => void;
  onClearVideo: () => void;
};

export function SelectorMultimediaProducto({ photos, photoPreviews, onSelectPhotos, onRemovePhotoAt, onClearPhotos, formatFileSize, video, videoPreviewUrl, onSelectVideo, onClearVideo }: Props) {
  return (
    <>
  <div className="field field-wide">
                  <label htmlFor="product-photos">
                    Fotografías del producto (hasta 10)
                  </label>
                  <input
                    id="product-photos"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={onSelectPhotos}
                    required={photos.length === 0}
                  />
                  <small>
                    {photos.length
                      ? `${photos.length}/10 fotografía(s) seleccionada(s)`
                      : "Formatos: JPG, PNG, WEBP o GIF."}
                  </small>
                  {photoPreviews.length > 0 && (
                    <>
                      <div className="media-preview-grid" aria-label="Vista previa de fotografías">
                        {photoPreviews.map((item, idx) => (
                          <div className="media-preview-card" key={`${item.file.name}-${idx}`}>
                            <div className="media-preview-frame">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.url}
                                alt={`Vista previa ${idx + 1}: ${item.file.name}`}
                                className="media-preview-img"
                              />
                              <button
                                type="button"
                                className="media-preview-remove"
                                aria-label={`Quitar ${item.file.name}`}
                                onClick={() => onRemovePhotoAt(idx)}
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <div className="media-preview-caption">
                              <span className="media-preview-name" title={item.file.name}>
                                {item.file.name}
                              </span>
                              <span className="media-preview-meta tabular">
                                {idx === 0 ? "Portada · " : ""}
                                {formatFileSize(item.file.size)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div>
                        <button
                          className="button-secondary"
                          type="button"
                          onClick={onClearPhotos}
                        >
                          Quitar fotografías
                        </button>
                      </div>
                    </>
                  )}
                </div>
                <div className="field field-wide">
                  <label htmlFor="product-video">Video del producto (opcional)</label>
                  <input
                    id="product-video"
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={onSelectVideo}
                  />
                  <small>
                    {video
                      ? `${video.name} · ${formatFileSize(video.size)}`
                      : "Formatos: MP4, WEBM o MOV."}
                  </small>
                  {video && videoPreviewUrl && (
                    <div className="media-video-preview" aria-label="Vista previa de video">
                      <video
                        src={videoPreviewUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="media-video-player"
                      />
                      <div className="media-video-bar">
                        <span className="media-preview-name" title={video.name}>
                          {video.name}
                        </span>
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={onClearVideo}
                        >
                          Quitar video
                        </button>
                      </div>
                    </div>
                  )}
                </div>
    </>
  );
}
