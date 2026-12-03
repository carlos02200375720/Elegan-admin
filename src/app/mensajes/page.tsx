"use client";

import { FormEvent, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, RefreshCw, Search, Send, X } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { subscribeRealtime } from "@/lib/realtime-events";
import {
  listMessageConversationsPage,
  listMessageHistoryPage,
  listOrders,
  MessageItem,
  MessageThread,
  replyToClientMessage,
  uploadAdminMedia,
  resolveAdminMessageMediaUrl,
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

function sortMessagesChronologically(messages: MessageItem[]): MessageItem[] {
  return [...messages].sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : Number.NaN;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : Number.NaN;
    if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
      return aTime - bTime;
    }
    const byDate = String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    return byDate || String(a.id || "").localeCompare(String(b.id || ""));
  });
}

function MensajeAdjunto({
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

function MensajesInbox() {
  const searchParams = useSearchParams();
  const initialUserId = searchParams.get("user_id") ?? "";
  const { token, handleUnauthorized } = useAdminAuth();

  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const selectedUserIdRef = useRef(initialUserId);
  const threadRequestRef = useRef(0);
  const listRequestRef = useRef(0);
  selectedUserIdRef.current = selectedUserId;
  const [activeMessages, setActiveMessages] = useState<MessageItem[]>([]);
  const [historyCursor, setHistoryCursor] = useState<string | undefined>();
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [loadingMoreThreads, setLoadingMoreThreads] = useState(false);
  const [nextThreadsCursor, setNextThreadsCursor] = useState<string | undefined>();
  const [hasMoreThreads, setHasMoreThreads] = useState(false);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [uploadedReplyAttachment, setUploadedReplyAttachment] = useState<{
    mediaUrl: string;
    mediaType: "image" | "video";
  } | null>(null);
  const [error, setError] = useState("");
  const [loadedThreadUserId, setLoadedThreadUserId] = useState("");
  const conversationBodyRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollToBottomRef = useRef(true);
  const shouldStickToBottomRef = useRef(true);
  const preserveScrollSnapshotRef = useRef<{ scrollHeight: number; scrollTop: number } | null>(null);
  const lastMessageCountRef = useRef(0);
  const replyIdempotencyKeyRef = useRef("");
  const replyFileInputRef = useRef<HTMLInputElement | null>(null);
  const lastLocalReplyAtRef = useRef(0);
  const customerDirectoryRef = useRef<Map<string, { name?: string; email?: string }>>(new Map());
  const ordersLookupStartedRef = useRef(false);
  const historyNameLookupTriedRef = useRef<Set<string>>(new Set());

  const persistCustomerDirectory = useCallback(() => {
    try {
      const obj: Record<string, { name?: string; email?: string }> = {};
      customerDirectoryRef.current.forEach((value, key) => {
        if (value.name || value.email) obj[key] = value;
      });
      window.localStorage.setItem("elegan_admin_client_names_v1", JSON.stringify(obj));
    } catch {
      // Ignorar si el navegador restringe localStorage.
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("elegan_admin_client_names_v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, { name?: string; email?: string }>;
      if (parsed && typeof parsed === "object") {
        for (const [uid, entry] of Object.entries(parsed)) {
          if (uid && entry && (entry.name || entry.email)) {
            customerDirectoryRef.current.set(uid, {
              name: typeof entry.name === "string" ? entry.name : undefined,
              email: typeof entry.email === "string" ? entry.email : undefined,
            });
          }
        }
      }
    } catch {
      // Ignorar errores de caché local.
    }
  }, []);

  const applyDirectoryToThread = useCallback((thread: MessageThread): MessageThread => {
    const known = customerDirectoryRef.current.get(thread.userId);
    if (thread.hasResolvedName) {
      if (known?.name !== thread.userName || (thread.userEmail && known?.email !== thread.userEmail)) {
        customerDirectoryRef.current.set(thread.userId, {
          name: thread.userName,
          email: thread.userEmail ?? known?.email,
        });
        persistCustomerDirectory();
      }
      return thread;
    }
    if (!known) return thread;
    const resolvedName = known.name || thread.userEmail || known.email;
    const resolvedEmail = thread.userEmail || known.email;
    return {
      ...thread,
      userName: resolvedName || thread.userName,
      userEmail: resolvedEmail,
      hasResolvedName: Boolean(known.name),
    };
  }, [persistCustomerDirectory]);

  const resolveMissingNamesFromHistory = useCallback(
    async (candidateThreads: MessageThread[]) => {
      if (!token) return;
      const pendingIds = candidateThreads
        .filter((thread) => !thread.hasResolvedName && !historyNameLookupTriedRef.current.has(thread.userId))
        .map((thread) => thread.userId);
      if (pendingIds.length === 0) return;
      for (const uid of pendingIds) {
        historyNameLookupTriedRef.current.add(uid);
      }

      const concurrency = 4;
      for (let i = 0; i < pendingIds.length; i += concurrency) {
        const batch = pendingIds.slice(i, i + concurrency);
        const results = await Promise.allSettled(
          batch.map(async (uid) => {
            const page = await listMessageHistoryPage(token, uid, undefined, handleUnauthorized);
            return { uid, page };
          })
        );
        let updated = false;
        for (const res of results) {
          if (res.status !== "fulfilled") continue;
          const { uid, page } = res.value;
          if (!page.hasResolvedName && !page.userEmail) continue;
          const prev = customerDirectoryRef.current.get(uid);
          const nextName = page.hasResolvedName ? page.userName : prev?.name;
          const nextEmail = page.userEmail || prev?.email;
          if (nextName !== prev?.name || nextEmail !== prev?.email) {
            customerDirectoryRef.current.set(uid, { name: nextName, email: nextEmail });
            updated = true;
          }
        }
        if (updated) {
          persistCustomerDirectory();
          setThreads((current) => current.map(applyDirectoryToThread));
        }
      }
    },
    [token, handleUnauthorized, applyDirectoryToThread, persistCustomerDirectory]
  );

  const ensureOrdersCustomerDirectory = useCallback(async () => {
    if (!token || ordersLookupStartedRef.current) return;
    ordersLookupStartedRef.current = true;
    try {
      const orderPage = await listOrders(token, handleUnauthorized);
      let updated = false;
      for (const order of orderPage.items) {
        const uid = typeof order.userId === "string" ? order.userId.trim() : "";
        if (!uid) continue;
        const name = typeof order.customerName === "string" ? order.customerName.trim() : "";
        const email = typeof order.customerEmail === "string" ? order.customerEmail.trim() : "";
        if (!name && !email) continue;
        const prev = customerDirectoryRef.current.get(uid);
        if (!prev?.name && name) {
          customerDirectoryRef.current.set(uid, { name, email: email || prev?.email });
          updated = true;
        } else if (!prev?.email && email) {
          customerDirectoryRef.current.set(uid, { name: prev?.name, email });
          updated = true;
        }
      }
      if (updated) {
        persistCustomerDirectory();
        setThreads((current) => current.map(applyDirectoryToThread));
      }
    } catch {
      // Si no se pueden consultar las órdenes, mantener los datos actuales sin mostrar error.
    }
  }, [token, handleUnauthorized, applyDirectoryToThread, persistCustomerDirectory]);

  const loadAllThreads = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) {
      setLoadingList(true);
      setError("");
    }
    const requestId = ++listRequestRef.current;
    try {
      const page = await listMessageConversationsPage(token, undefined, handleUnauthorized);
      if (requestId !== listRequestRef.current) return;
      const enriched = page.threads.map(applyDirectoryToThread);
      setThreads((current) => {
        if (!silent || current.length === 0) return enriched;
        const incomingIds = new Set(enriched.map((thread) => thread.userId));
        const extraLoaded = current.filter((thread) => !incomingIds.has(thread.userId));
        return [...enriched, ...extraLoaded];
      });
      setNextThreadsCursor(page.nextCursor);
      setHasMoreThreads(page.hasMore);
      setSelectedUserId((current) => {
        if (current) return current;
        return enriched[0]?.userId ?? "";
      });
      if (enriched.some((thread) => !thread.hasResolvedName)) {
        void resolveMissingNamesFromHistory(enriched);
        void ensureOrdersCustomerDirectory();
      }
    } catch (err) {
      if (requestId === listRequestRef.current) {
        setError(err instanceof Error ? err.message : "Error al cargar los mensajes.");
      }
    } finally {
      if (requestId === listRequestRef.current) setLoadingList(false);
    }
  }, [token, handleUnauthorized, applyDirectoryToThread, ensureOrdersCustomerDirectory, resolveMissingNamesFromHistory]);

  const loadMoreThreads = useCallback(async () => {
    if (!token || !nextThreadsCursor || loadingMoreThreads) return;
    setLoadingMoreThreads(true);
    try {
      const page = await listMessageConversationsPage(token, nextThreadsCursor, handleUnauthorized);
      const enriched = page.threads.map(applyDirectoryToThread);
      setThreads((current) => {
        const byUser = new Map(current.map((thread) => [thread.userId, thread]));
        for (const thread of enriched) {
          if (!byUser.has(thread.userId)) byUser.set(thread.userId, thread);
        }
        return Array.from(byUser.values());
      });
      setNextThreadsCursor(page.nextCursor);
      setHasMoreThreads(page.hasMore);
      if (enriched.some((thread) => !thread.hasResolvedName)) {
        void resolveMissingNamesFromHistory(enriched);
        void ensureOrdersCustomerDirectory();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar más conversaciones.");
    } finally {
      setLoadingMoreThreads(false);
    }
  }, [token, nextThreadsCursor, loadingMoreThreads, handleUnauthorized, applyDirectoryToThread, ensureOrdersCustomerDirectory, resolveMissingNamesFromHistory]);

  const loadThreadDetail = useCallback(
    async (userId: string, silent = false) => {
      if (!token || !userId) {
        setActiveMessages([]);
        setLoadedThreadUserId("");
        return;
      }
      if (!silent) {
        setLoadingThread(true);
        setHistoryCursor(undefined);
        setHasMoreHistory(false);
        pendingScrollToBottomRef.current = true;
        shouldStickToBottomRef.current = true;
        preserveScrollSnapshotRef.current = null;
      }
      const requestId = ++threadRequestRef.current;
      try {
        const page = await listMessageHistoryPage(token, userId, undefined, handleUnauthorized);
        if (requestId !== threadRequestRef.current || selectedUserIdRef.current !== userId) return;
        setActiveMessages(sortMessagesChronologically(page.messages));
        setLoadedThreadUserId(userId);
        setHistoryCursor(page.nextCursor);
        setHasMoreHistory(page.hasMore);
        if (page.hasResolvedName || page.userEmail) {
          const prev = customerDirectoryRef.current.get(userId);
          customerDirectoryRef.current.set(userId, {
            name: page.hasResolvedName ? page.userName : prev?.name,
            email: page.userEmail || prev?.email,
          });
          persistCustomerDirectory();
          setThreads((current) =>
            current.map((thread) =>
              thread.userId === userId ? applyDirectoryToThread(thread) : thread
            )
          );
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
    [token, handleUnauthorized, applyDirectoryToThread, persistCustomerDirectory]
  );

  const loadOlderMessages = useCallback(async () => {
    const userId = selectedUserIdRef.current;
    const cursor = historyCursor;
    if (!token || !userId || !cursor || loadingOlderMessages) return;
    setLoadingOlderMessages(true);
    try {
      const page = await listMessageHistoryPage(token, userId, cursor, handleUnauthorized);
      if (selectedUserIdRef.current !== userId) return;
      const container = conversationBodyRef.current;
      if (container) {
        preserveScrollSnapshotRef.current = {
          scrollHeight: container.scrollHeight,
          scrollTop: container.scrollTop,
        };
      }
      shouldStickToBottomRef.current = false;
      setActiveMessages((current) => {
        const byId = new Map(current.map((message) => [message.id, message]));
        for (const message of page.messages) {
          if (message.id && !byId.has(message.id)) byId.set(message.id, message);
        }
        return sortMessagesChronologically(Array.from(byId.values()));
      });
      setHistoryCursor(page.nextCursor);
      setHasMoreHistory(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar mensajes anteriores.");
    } finally {
      setLoadingOlderMessages(false);
    }
  }, [token, historyCursor, loadingOlderMessages, handleUnauthorized]);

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
      if (Date.now() - lastLocalReplyAtRef.current > 2500) {
        void loadAllThreads(true);
      }
      const currentUserId = selectedUserIdRef.current;
      if (currentUserId) void loadThreadDetail(currentUserId, true);
    });
  }, [token, loadAllThreads, loadThreadDetail]);

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedUserId) return;
    const text = replyText.trim();
    if (!text && !replyFile) return;

    setSending(true);
    setError("");
    try {
      let attachment = uploadedReplyAttachment ?? undefined;
      if (replyFile && !attachment) {
        const uploaded = await uploadAdminMedia(replyFile, token, handleUnauthorized, true);
        if (!uploaded.url) throw new Error("El servidor no devolvió la URL del adjunto.");
        attachment = {
          mediaUrl: uploaded.url,
          mediaType: uploaded.contentType?.toLowerCase().startsWith("video/") ? "video" : "image",
        };
        setUploadedReplyAttachment(attachment);
      }
      if (!replyIdempotencyKeyRef.current) {
        replyIdempotencyKeyRef.current = crypto.randomUUID();
      }
      lastLocalReplyAtRef.current = Date.now();
      await replyToClientMessage(
        selectedUserId, text, token, handleUnauthorized, attachment,
        replyIdempotencyKeyRef.current
      );
      lastLocalReplyAtRef.current = Date.now();
      replyIdempotencyKeyRef.current = "";
      setReplyText("");
      setReplyFile(null);
      setUploadedReplyAttachment(null);
      if (replyFileInputRef.current) replyFileInputRef.current.value = "";
      const previewText =
        text || (attachment?.mediaType === "video" ? "Vídeo adjunto" : "Imagen adjunta");
      const nowIso = new Date().toISOString();
      setThreads((current) =>
        current.map((thread) =>
          thread.userId === selectedUserId
            ? { ...thread, lastText: previewText, lastAt: nowIso }
            : thread
        )
      );
      pendingScrollToBottomRef.current = true;
      shouldStickToBottomRef.current = true;
      await loadThreadDetail(selectedUserId, true);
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

  const scrollConversationToBottom = useCallback(() => {
    const container = conversationBodyRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, []);

  const handleConversationScroll = useCallback(() => {
    const container = conversationBodyRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    shouldStickToBottomRef.current = distanceFromBottom < 120;
  }, []);

  const handleAttachmentLoaded = useCallback(() => {
    if (shouldStickToBottomRef.current) {
      scrollConversationToBottom();
    }
  }, [scrollConversationToBottom]);

  useLayoutEffect(() => {
    const container = conversationBodyRef.current;
    if (!container || loadingThread || loadedThreadUserId !== selectedUserId) return;

    const snapshot = preserveScrollSnapshotRef.current;
    if (snapshot) {
      preserveScrollSnapshotRef.current = null;
      container.scrollTop = snapshot.scrollTop + (container.scrollHeight - snapshot.scrollHeight);
      lastMessageCountRef.current = activeMessages.length;
      return;
    }

    const hasNewMessages = activeMessages.length > lastMessageCountRef.current;
    if (pendingScrollToBottomRef.current || (hasNewMessages && shouldStickToBottomRef.current)) {
      pendingScrollToBottomRef.current = false;
      scrollConversationToBottom();
      const rafId = window.requestAnimationFrame(() => {
        if (shouldStickToBottomRef.current) {
          scrollConversationToBottom();
        }
      });
      lastMessageCountRef.current = activeMessages.length;
      return () => window.cancelAnimationFrame(rafId);
    }

    lastMessageCountRef.current = activeMessages.length;
  }, [selectedUserId, loadedThreadUserId, activeMessages, loadingThread, scrollConversationToBottom]);

  return (
    <AdminShell
      title="Mensajes"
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
            {hasMoreThreads && !search.trim() && (
              <button
                type="button"
                className="button-secondary"
                disabled={loadingMoreThreads}
                onClick={() => void loadMoreThreads()}
                style={{ width: "100%", margin: "10px 0" }}
              >
                {loadingMoreThreads ? "Cargando..." : "Cargar más conversaciones"}
              </button>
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

              <div
                className="conversation-body"
                ref={conversationBodyRef}
                onScroll={handleConversationScroll}
              >
                {hasMoreHistory && !loadingThread && (
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={loadingOlderMessages}
                    onClick={() => void loadOlderMessages()}
                    style={{ margin: "0 auto 12px", display: "block" }}
                  >
                    {loadingOlderMessages ? "Cargando..." : "Cargar mensajes anteriores"}
                  </button>
                )}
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
                            <MensajeAdjunto
                              message={msg}
                              token={token}
                              onUnauthorized={handleUnauthorized}
                              onMediaLoaded={handleAttachmentLoaded}
                            />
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
                <div className="msg-composer-main">
                  {replyFile && (
                    <div className="msg-attach-chip">
                      <span>{replyFile.name}</span>
                      <button
                        type="button"
                        className="msg-attach-remove"
                        aria-label="Quitar archivo adjunto"
                        onClick={() => {
                          setReplyFile(null);
                          setUploadedReplyAttachment(null);
                          replyIdempotencyKeyRef.current = "";
                          if (replyFileInputRef.current) replyFileInputRef.current.value = "";
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}
                  <div className="msg-composer-field">
                    <label
                      className="msg-attach-trigger"
                      title="Adjuntar imagen o vídeo"
                      aria-label="Adjuntar imagen o vídeo"
                    >
                      <Plus size={16} />
                      <input
                        ref={replyFileInputRef}
                        type="file"
                        className="msg-attach-input"
                        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                        onChange={(e) => {
                          setReplyFile(e.target.files?.[0] ?? null);
                          setUploadedReplyAttachment(null);
                          replyIdempotencyKeyRef.current = "";
                        }}
                      />
                    </label>
                    <textarea
                      rows={1}
                      value={replyText}
                      onChange={(e) => {
                        setReplyText(e.target.value);
                        replyIdempotencyKeyRef.current = "";
                      }}
                      placeholder="Escribe tu respuesta para el cliente..."
                      aria-label="Responder mensaje"
                    />
                  </div>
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
