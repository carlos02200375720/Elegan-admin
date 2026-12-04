export const ORDER_STATUSES = [
  { value: "confirmado", label: "Confirmado", tone: "info" },
  { value: "en_proceso", label: "En proceso", tone: "warning" },
  { value: "enviado", label: "Enviado", tone: "info" },
  { value: "entregado", label: "Entregado", tone: "success" },
  { value: "cancelado", label: "Cancelado", tone: "danger" },
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number]["value"];

export type OrderItem = {
  productId?: string;
  name?: string;
  title?: string;
  quantity?: number;
  price?: number;
  priceDOP?: string | number;
  priceFormatted?: string;
  size?: string;
  color?: string;
  imageUrl?: string;
  shippingMethodId?: string;
  shippingMethodName?: string;
  shippingPriceDOP?: string | number;
  shippingPriceFormatted?: string;
  shippingDeliveryTime?: string;
  shippingOrigin?: string;
  [key: string]: unknown;
};

export type Order = {
  id: string;
  orderNumber?: string;
  userId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  address?: string;
  city?: string;
  status: string;
  total?: number;
  totalFormatted?: string;
  totalDOP?: string | number;
  totalDOPFormatted?: string;
  subtotalDOP?: string | number;
  subtotalDOPFormatted?: string;
  shippingTotalDOP?: string | number;
  shippingTotalDOPFormatted?: string;
  couponCode?: string;
  couponDiscountDOP?: string | number;
  couponDiscountDOPFormatted?: string;
  paymentMethod?: "bank_transfer" | "cash_on_delivery" | string;
  paymentStatus?: string;
  paymentProofObjectName?: string;
  bankAccount?: { bankName?: string; accountNumber?: string; accountType?: string; holderName?: string; holderDocument?: string };
  cashOnDeliveryAccepted?: boolean;
  subtotal?: number;
  items?: OrderItem[];
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

