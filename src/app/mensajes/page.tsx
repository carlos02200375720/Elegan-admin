"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw, Search, Send } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { subscribeRealtime } from "@/lib/realtime-events";
import {
  listMessages,
  MessageItem,
  MessageThread,
  replyToClientMessage,
  uploadAdminMedia,
} from "@/lib/admin-api";

function isFromAdmin(msg: MessageItem): boolean {
  if (typeof msg.fromAdmin === "boolean") return msg.fromAdmin;
  if (typeof msg.isAdmin === "boolean") return msg.isAdmin;
  const role = String(msg.senderRole ?? msg.sender ?? "").toLowerCase();
  return role === "admin" || role === "administrador" || role === "staff" || role === "support";
}

function formatTime(raw?: string): string {
  if (!raw) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString("es-DO", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MensajesInbox() {
  const searchParams = useSearchParams();
  const initialUserId = searchParams.get("user_id") ?? "";
  const { token, handleUnauthorized } = useAdminAuth();

  const [threads, setThreads] = useState<MessageThread[]>([]);
  const threadsRef = useRef<MessageThread[]>([]);
  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const selectedUserIdRef = useRef(initialUserId);
  const threadRequestRef = useRef(0);
  const listRequestRef = useRef(0);
  selectedUserIdRef.current = selectedUserId;
  const [activeMessages, setActiveMessages] = useState<MessageItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const conversationBodyRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledThreadRef = useRef("");
  const lastMessageCountRef = useRef(0);

  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  const loadAllThreads = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) {
      setLoadingList(true);
      setError("");
    }
    const requestId = ++listRequestRef.current;
    try {
      const result = await listMessages(token, undefined, handleUnauthorized);
      if (requestId !== listRequestRef.current) return;
      setThreads(result);
      setSelectedUserId((current) => {
        if (current) return current;
        return result[0]?.userId ?? "";
      });
    } catch (err) {
      if (requestId === listRequestRef.current) {
        setError(err instanceof Error ? err.message : "Error al cargar los mensajes.");
      }
    } finally {
      if (requestId === listRequestRef.current) setLoadingList(false);
    }
  }, [token, handleUnauthorized]);

  const loadThreadDetail = useCallback(
    async (userId: string, silent = false) => {
      if (!token || !userId) {
        setActiveMessages([]);
        return;
      }
      if (!silent) setLoadingThread(true);
      const requestId = ++threadRequestRef.current;
      try {
        const result = await listMessages(token, userId, handleUnauthorized);
        if (requestId !== threadRequestRef.current || selectedUserIdRef.current !== userId) return;
        const match = result.find((t) => t.userId === userId) ?? result[0];
        if (match) {
          setActiveMessages(match.messages);
        } else {
          const fallback = threadsRef.current.find((t) => t.userId === userId);
          setActiveMessages(fallback?.messages ?? []);
        }
      } catch (err) {
        if (requestId === threadRequestRef.current && selectedUserIdRef.current === userId) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo consultar la conversación del cliente."
          );
        }
      } finally {
        if (requestId === threadRequestRef.current) setLoadingThread(false);
      }
    },
    [token, handleUnauthorized]
  );

  useEffect(() => {
    void loadAllThreads();
  }, [loadAllThreads]);

  useEffect(() => {
    if (selectedUserId) {
      void loadThreadDetail(selectedUserId);
    }
  }, [selectedUserId, loadThreadDetail]);

  // Reutiliza el WebSocket general administrado por AdminShell.
  // Cambiar de conversación no debe abrir ni cerrar conexiones de red.
  useEffect(() => {
    if (!token) return;
    return subscribeRealtime(["supportMessages"], () => {
      void loadAllThreads(true);
      const currentUserId = selectedUserIdRef.current;
      if (currentUserId) void loadThreadDetail(currentUserId, true);
    });
  }, [token, loadAllThreads, loadThreadDetail]);

  // Respaldo de sincronización: no dependemos exclusivamente del WebSocket.
  // Si el evento en tiempo real se pierde o la conexión se interrumpe,
  // la bandeja recupera mensajes nuevos en el siguiente ciclo.
  useEffect(() => {
    if (!token) return;
    const threadInterval = window.setInterval(() => {
      const currentUserId = selectedUserIdRef.current;
      if (currentUserId) void loadThreadDetail(currentUserId, true);
    }, 5000);
    const inboxInterval = window.setInterval(() => {
      void loadAllThreads(true);
    }, 20000);
    return () => {
      window.clearInterval(threadInterval);
      window.clearInterval(inboxInterval);
    };
  }, [token, loadAllThreads, loadThreadDetail]);

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedUserId) return;
    const text = replyText.trim();
    if (!text && !replyFile) return;

    setSending(true);
    setError("");
    setNotice("");
    try {
      let attachment: { mediaUrl: string; mediaType: "image" | "video" } | undefined;
      if (replyFile) {
        const uploaded = await uploadAdminMedia(replyFile, token, handleUnauthorized);
        if (!uploaded.url) throw new Error("El servidor no devolvió la URL del adjunto.");
        attachment = {
          mediaUrl: uploaded.url,
          mediaType: uploaded.contentType?.toLowerCase().startsWith("video/") ? "video" : "image",
        };
      }
      await replyToClientMessage(selectedUserId, text, token, handleUnauthorized, attachment);
      setReplyText("");
      setReplyFile(null);
      setNotice("Respuesta enviada.");
      await Promise.all([loadThreadDetail(selectedUserId), loadAllThreads()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar la respuesta.");
    } finally {
      setSending(false);
    }
  }

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.userName.toLowerCase().includes(q) ||
        t.userId.toLowerCase().includes(q) ||
        (t.userEmail ?? "").toLowerCase().includes(q)
    );
  }, [threads, search]);

  const selectedThread = threads.find((t) => t.userId === selectedUserId);

  useEffect(() => {
    const container = conversationBodyRef.current;
    if (!container || loadingThread) return;

    const threadChanged = lastScrolledThreadRef.current !== selectedUserId;
    const hasNewMessages = activeMessages.length > lastMessageCountRef.current;
    const nearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 140;

    if (threadChanged || (hasNewMessages && nearBottom)) {
      container.scrollTop = container.scrollHeight;
    }

    lastScrolledThreadRef.current = selectedUserId;
    lastMessageCountRef.current = activeMessages.length;
  }, [selectedUserId, activeMessages.length, loadingThread]);

  return (
    <AdminShell
      title="Mensajes"
      subtitle="Consulta las conversaciones enviadas por los clientes desde la tienda y responde directamente."
      fixedHeight
      actions={
        <button
          type="button"
          className="button-secondary"
          disabled={loadingList}
          onClick={() => void loadAllThreads()}
        >
          <RefreshCw size={14} />
          <span>{loadingList ? "Actualizando..." : "Actualizar"}</span>
        </button>
      }
    >
      {error && (
        <p className="message error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="message success" role="status">
          {notice}
        </p>
      )}

      <div className="inbox-grid">
        <div className="inbox-threads">
          <div className="inbox-threads-head">
            <span>Conversaciones</span>
            <span className="panel-meta tabular">{threads.length}</span>
          </div>
          <div className="inbox-threads-search">
            <div className="search-box" style={{ maxWidth: "100%" }}>
              <Search size={14} />
              <input
                type="search"
                placeholder="Buscar cliente..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar conversaciones"
              />
            </div>
          </div>
          <div className="thread-list">
            {loadingList ? (
              <div style={{ padding: 14 }}>
                <div className="skeleton-row" />
                <div className="skeleton-row" />
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="empty-state">
                <p className="muted">No hay mensajes recibidos.</p>
              </div>
            ) : (
              filteredThreads.map((thread) => (
                <button
                  key={thread.userId}
                  type="button"
                  className={`thread-item ${
                    selectedUserId === thread.userId ? "is-active" : ""
                  }`}
                  onClick={() => setSelectedUserId(thread.userId)}
                >
                  <span className="thread-item-name">{thread.userName}</span>
                  <span className="thread-item-preview">
                    {thread.lastText || "Sin mensajes"}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="inbox-conversation">
          {!selectedUserId ? (
            <div className="empty-state" style={{ margin: "auto" }}>
              <p className="muted">
                Selecciona una conversación para leer el historial y responder.
              </p>
            </div>
          ) : (
            <>
              <div className="conversation-head">
                <div>
                  <strong>{selectedThread?.userName || `Cliente ${selectedUserId}`}</strong>
                  <div className="muted-sm mono">
                    ID: {selectedUserId}
                    {selectedThread?.userEmail ? ` · ${selectedThread.userEmail}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={loadingThread}
                  onClick={() => void loadThreadDetail(selectedUserId)}
                >
                  <RefreshCw size={14} />
                  <span>Recargar hilo</span>
                </button>
              </div>

              <div className="conversation-body" ref={conversationBodyRef}>
                {loadingThread ? (
                  <p className="muted">Cargando conversación...</p>
                ) : activeMessages.length === 0 ? (
                  <p className="muted">No hay mensajes en este hilo.</p>
                ) : (
                  activeMessages.map((msg, idx) => {
                    const admin = isFromAdmin(msg);
                    return (
                      <div
                        key={msg.id || `${idx}-${msg.createdAt || ""}`}
                        className={`msg-bubble ${admin ? "is-admin" : ""}`}
                      >
                        {msg.text && <div>{msg.text}</div>}
                        {msg.mediaUrl && (
                          <div style={{ marginTop: 8 }}>
                            {String(msg.mediaType || "").toLowerCase() === "video" ? (
                              <video
                                controls
                                preload="metadata"
                                src={String(msg.mediaUrl)}
                                style={{ display: "block", maxWidth: "min(100%, 360px)", maxHeight: 320, borderRadius: 10 }}
                              />
                            ) : (
                              <a href={String(msg.mediaUrl)} target="_blank" rel="noreferrer">
                                <img
                                  src={String(msg.mediaUrl)}
                                  alt="Adjunto de la conversación"
                                  loading="lazy"
                                  style={{ display: "block", maxWidth: "min(100%, 360px)", maxHeight: 320, objectFit: "contain", borderRadius: 10 }}
                                />
                              </a>
                            )}
                          </div>
                        )}
                        <div className="msg-meta">
                          {admin ? "Administración" : selectedThread?.userName || "Cliente"}
                          {msg.createdAt ? ` · ${formatTime(msg.createdAt)}` : ""}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form className="msg-composer" onSubmit={handleSendReply}>
                <div style={{ display: "grid", gap: 8, flex: 1, minWidth: 0 }}>
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Escribe tu respuesta para el cliente..."
                    aria-label="Responder mensaje"
                  />
                  <label className="muted-sm">
                    Adjuntar evidencia (imagen o vídeo)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                      onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {replyFile && (
                    <div className="muted-sm">
                      {replyFile.name}
                      <button type="button" className="button-secondary" onClick={() => setReplyFile(null)}>
                        Quitar archivo
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  className="button-primary"
                  disabled={sending || (!replyText.trim() && !replyFile)}
                >
                  <Send size={14} />
                  <span>{sending ? "Enviando..." : "Enviar"}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </AdminShell>
  );
}

export default function MensajesPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="Mensajes" fixedHeight>
          <p className="muted">Cargando bandeja de mensajes...</p>
        </AdminShell>
      }
    >
      <MensajesInbox />
    </Suspense>
  );
}
