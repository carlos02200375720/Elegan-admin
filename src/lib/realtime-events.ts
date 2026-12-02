export type EleganRealtimeEvent = {
  type: "data_changed";
  collection: string;
  operation?: string;
  documentId?: string;
};

export function subscribeRealtime(
  collections: string[],
  onChange: (event: EleganRealtimeEvent) => void
): () => void {
  const accepted = new Set(collections);
  const pending = new Map<string, ReturnType<typeof setTimeout>>();
  const latest = new Map<string, EleganRealtimeEvent>();

  const handler = (event: Event) => {
    const detail = (event as CustomEvent<EleganRealtimeEvent>).detail;
    if (!detail || !accepted.has(detail.collection)) return;

    latest.set(detail.collection, detail);
    const previous = pending.get(detail.collection);
    if (previous) clearTimeout(previous);

    // Agrupa ráfagas de escrituras de una misma colección para evitar
    // disparar varias consultas HTTP cuando una operación genera varios eventos.
    const waitMs = detail.operation === "resync" ? 0 : 100;
    pending.set(detail.collection, setTimeout(() => {
      pending.delete(detail.collection);
      const current = latest.get(detail.collection);
      latest.delete(detail.collection);
      if (current) onChange(current);
    }, waitMs));
  };

  window.addEventListener("elegan:realtime", handler);
  return () => {
    window.removeEventListener("elegan:realtime", handler);
    pending.forEach((timer) => clearTimeout(timer));
    pending.clear();
    latest.clear();
  };
}
