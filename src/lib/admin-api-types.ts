export type AdminUser = {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  phone?: string;
  address?: string;
  city?: string;
  [key: string]: unknown;
};

export type ShippingMethod = {
  id: string;
  name: string;
  price: number;
  deliveryTime: string;
  origin: string;
};

export type Product = {
  id: string;
  name: string;
  description?: string;
  category?: string;
  price?: number;
  priceFormatted?: string;
  stock?: number;
  sizes?: string[];
  colors?: string[];
  shippingMethods?: ShippingMethod[];
  allowCashOnDelivery?: boolean;
  imageUrl?: string;
  images?: string[];
  videoUrl?: string;
  hasVideo?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type Category = {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
};

export type Coupon = {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type Announcement = {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  tag?: string;
  discount?: string;
  destinationType?: "category" | "product";
  destinationId?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

export type AnnouncementCreateInput = {
  id?: string;
  title: string;
  description?: string;
  imageUrl?: string;
  tag?: string;
  discount?: string;
  destinationType?: "category" | "product";
  destinationId?: string;
  isActive?: boolean;
};

export type AnnouncementUpdateInput = {
  title?: string;
  description?: string;
  imageUrl?: string;
  tag?: string;
  discount?: string;
  destinationType?: "category" | "product";
  destinationId?: string;
  isActive?: boolean;
};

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

export type AdminProfile = {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  role?: string;
  [key: string]: unknown;
};

export type AdminProfileUpdate = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
};

export type MessageItem = {
  id?: string;
  userId?: string;
  user_id?: string;
  userName?: string;
  userEmail?: string;
  sender?: string;
  senderRole?: string;
  fromAdmin?: boolean;
  isAdmin?: boolean;
  text: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaName?: string;
  createdAt?: string;
  timestamp?: string;
  [key: string]: unknown;
};

export type MessageThread = {
  userId: string;
  userName: string;
  userEmail?: string;
  hasResolvedName?: boolean;
  lastText: string;
  lastAt?: string;
  messages: MessageItem[];
};

export type UploadedMedia = {
  url: string;
  objectName?: string;
  contentType?: string;
  size?: number;
};

