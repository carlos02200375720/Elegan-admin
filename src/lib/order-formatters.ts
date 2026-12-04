import { ORDER_STATUSES } from "@/lib/admin-api";
import type { Order, OrderItem, OrderStatus } from "@/lib/admin-api";

export function getStatusInfo(status: string) {
  const known = ORDER_STATUSES.find((item) => item.value === status);
  if (known) return known;

  const labels: Record<string, { label: string; tone: string }> = {
    pendiente_confirmacion: { label: "Pendiente de confirmación", tone: "warning" },
    pendiente_pago: { label: "Pendiente de pago", tone: "warning" },
    pendiente_validacion: { label: "Comprobante en revisión", tone: "warning" },
    comprobante_rechazado: { label: "Comprobante rechazado", tone: "danger" },
  };
  const display = labels[status];
  return {
    value: status,
    label: (display?.label ?? status) || "Sin estado",
    tone: display?.tone ?? "muted",
  };
}

export function getAvailableOrderStatuses(order: Order): OrderStatus[] {
  const allowed: Record<string, OrderStatus[]> = {
    pendiente_confirmacion: ["confirmado", "cancelado"],
    pendiente_pago: ["cancelado"],
    pendiente_validacion: ["cancelado"],
    comprobante_rechazado: ["cancelado"],
    confirmado: ["en_proceso", "cancelado"],
    en_proceso: ["enviado", "cancelado"],
    enviado: ["entregado"],
  };
  if (
    order.paymentMethod === "bank_transfer" &&
    order.paymentStatus !== "verified"
  ) {
    return allowed[order.status]?.includes("cancelado") ? ["cancelado"] : [];
  }
  return allowed[order.status] ?? [];
}

export function formatDop(raw?: string | number | null, formatted?: string): string {
  const source = raw !== undefined && raw !== null && raw !== "" ? raw : formatted;
  if (source === undefined || source === null || source === "") return "—";

  if (typeof source === "number") {
    if (!Number.isSafeInteger(source) || source < 0) return "—";
    return "$" + source.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  const normalized = source.trim()
    .replace(/^RD\$\s*/i, "")
    .replace(/^DOP\s*/i, "")
    .replace(/^\$\s*/, "");
  const isGroupedInteger = /^\d{1,3}(?:\.\d{3})+$/.test(normalized);
  if (!/^\d+$/.test(normalized) && !isGroupedInteger) return "—";

  const integer = Number(normalized.replace(/\./g, ""));
  if (!Number.isSafeInteger(integer) || integer < 0) return "—";
  return "$" + integer.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatDate(raw?: string): string {
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString("es-DO", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(raw?: string): string {
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString("es-DO", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatPaymentMethod(method?: string): string {
  if (!method) return "";
  if (method === "bank_transfer") return "Transferencia bancaria";
  if (method === "cash_on_delivery") return "Pago contra entrega";
  return method;
}

export function formatPaymentStatus(status?: string): string {
  if (!status) return "";
  switch (status) {
    case "verified":
      return "Verificado";
    case "cancelled":
      return "Cancelado";
    case "expired":
      return "Vencido";
    case "awaiting_proof":
    case "pending_proof":
      return "Pendiente de comprobante";
    case "proof_submitted":
      return "Comprobante enviado";
    case "proof_rejected":
    case "rejected":
      return "Comprobante rechazado";
    case "pending":
      return "Pendiente";
    case "paid":
      return "Pagado";
    default:
      return status;
  }
}

export function getOrderItems(order: Order): OrderItem[] {
  if (Array.isArray(order.items)) return order.items;
  const record = order as Record<string, unknown>;
  for (const key of ["orderItems", "order_items", "lineItems", "line_items", "products"]) {
    if (Array.isArray(record[key])) return record[key] as OrderItem[];
  }
  return [];
}
