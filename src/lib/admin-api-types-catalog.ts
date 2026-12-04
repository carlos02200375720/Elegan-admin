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

