"use client";

import { useEffect, useState } from "react";
import type { MessageItem } from "@/lib/admin-api";
import { resolveAdminMessageMediaUrl } from "@/lib/admin-api";

export function MensajeAdjunto({
  message,
  token,
  onUnauthorized,
  onMediaLoaded,
}: {
  message: MessageItem;
  token: string;
  onUnauthorized: () => void;
  onMediaLoaded?: () => void;
}) {
  const [source, setSource] = useState("");
  useEffect(() => {
    const raw = String(message.mediaUrl || "");
    if (!raw) {
      setSource("");
      return;
    }
    if (!raw.startsWith("/api/movil/messages/media/")) {
      setSource(raw);
      return;
    }
    const controller = new AbortController();
    let objectUrl = "";
    setSource("");
    void fetch(resolveAdminMessageMediaUrl(raw), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => {
        if (response.status === 401 || response.status === 403) onUnauthorized();
        if (!response.ok) throw new Error("No se pudo cargar el adjunto privado.");
        return response.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSource("");
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [message.mediaUrl, token, onUnauthorized]);

  if (!source) return <span className="muted-sm">Cargando adjunto seguro...</span>;
  if (String(message.mediaType || "").toLowerCase() === "video") {
    return (
      <video
        controls
        preload="metadata"
        src={source}
        onLoadedMetadata={onMediaLoaded}
        style={{ display: "block", maxWidth: "min(100%, 360px)", maxHeight: 320, borderRadius: 10 }}
      />
    );
  }
  return (
    <a href={source} target="_blank" rel="noreferrer">
      <img
        src={source}
        alt="Adjunto de la conversación"
        loading="lazy"
        onLoad={onMediaLoaded}
        style={{ display: "block", maxWidth: "min(100%, 360px)", maxHeight: 320, objectFit: "contain", borderRadius: 10 }}
      />
    </a>
  );
}
