"use client";

import { Search } from "lucide-react";
import type { MessageThread } from "@/lib/admin-api";

type Props = {
  threads: MessageThread[];
  search: string;
  onSearchChange: (value: string) => void;
  loadingList: boolean;
  filteredThreads: MessageThread[];
  selectedUserId: string | null;
  onSelect: (userId: string) => void;
  hasMoreThreads: boolean;
  loadingMoreThreads: boolean;
  onLoadMore: () => void;
};

export function ListaConversaciones({
  threads,
  search,
  onSearchChange,
  loadingList,
  filteredThreads,
  selectedUserId,
  onSelect,
  hasMoreThreads,
  loadingMoreThreads,
  onLoadMore,
}: Props) {
  return (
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
                  onChange={(e) => onSearchChange(e.target.value)}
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
                    onClick={() => onSelect(thread.userId)}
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
                  onClick={onLoadMore}
                  style={{ width: "100%", margin: "10px 0" }}
                >
                  {loadingMoreThreads ? "Cargando..." : "Cargar más conversaciones"}
                </button>
              )}
            </div>
          </div>
  
  
  );
}
