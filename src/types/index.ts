import type { ObjectId } from "mongodb";

export const ROLES = ["admin", "user", "seller"] as const;
export type Role = (typeof ROLES)[number];
export const SELLER_STATUSES = ["pending", "approved", "rejected"] as const;
export type SellerStatus = (typeof SELLER_STATUSES)[number];

export type AuthUser = { id: string; name: string; email: string; role: Role; sellerStatus: SellerStatus | null; suspended: boolean };

export type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string;
  profileImage?: string | null;
  phone?: string | null;
  address?: string | null;
  role: Role;
  sellerStatus?: SellerStatus | null;
  businessName?: string | null;
  businessDescription?: string | null;
  isBanned?: boolean;
  sellerSuspended?: boolean;
  suspendReason?: string | null;
  wishlist?: ObjectId[];
  seed?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CategoryDoc = { _id: ObjectId; name: string; slug: string; description: string; image: string; isActive: boolean; seed?: boolean; createdAt: Date };

export const CONDITIONS = ["new", "like-new", "used", "refurbished"] as const;
export type Condition = (typeof CONDITIONS)[number];
export const LISTING_STATUSES = ["pending", "approved", "rejected", "sold", "active"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export type SellerSnapshot = { name: string; businessName: string | null; image: string | null };

export type ListingDoc = {
  _id: ObjectId;
  title: string;
  description: string;
  images: string[];
  price: number;
  categoryId: ObjectId;
  category: { name: string; slug: string };
  condition: Condition;
  location: string;
  sellerId: ObjectId;
  seller: SellerSnapshot;
  sellerBanned?: boolean;
  status: ListingStatus;
  rejectionReason?: string | null;
  isFeatured: boolean;
  views: number;
  previousPrice?: number | null;
  heldBy?: ObjectId | null;
  holdUntil?: Date | null;
  seed?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_STATUSES = ["unpaid", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type ShippingAddress = { name: string; phone: string; address: string; city: string };
export type OrderEvent = { status: OrderStatus | "placed" | "reviewed"; at: Date; note: string };

export type OrderDoc = {
  _id: ObjectId;
  buyerId: ObjectId;
  sellerId: ObjectId;
  listingId: ObjectId;
  listing: { title: string; image: string; price: number; condition: Condition };
  buyer: { name: string; email: string };
  seller: SellerSnapshot;
  amount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  shippingAddress: ShippingAddress;
  checkoutSessionId?: string | null;
  holdUntil?: Date | null;
  reviewed?: boolean;
  cancelReason?: string | null;
  timeline: OrderEvent[];
  seed?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PaymentDoc = {
  _id: ObjectId;
  orderId: ObjectId;
  buyerId: ObjectId;
  sellerId: ObjectId;
  listingTitle: string;
  transactionId: string;
  amount: number;
  method: string;
  status: "pending" | "paid" | "failed" | "refunded";
  refundId?: string | null;
  refundedAt?: Date | null;
  gatewayResponse: Record<string, unknown>;
  seed?: boolean;
  createdAt: Date;
};

export type ReviewDoc = {
  _id: ObjectId;
  orderId: ObjectId;
  reviewerId: ObjectId;
  reviewer: { name: string; image: string | null };
  sellerId: ObjectId;
  listingId: ObjectId;
  listing: { title: string; image: string };
  rating: number;
  comment: string;
  removed?: boolean;
  removedReason?: string | null;
  seed?: boolean;
  createdAt: Date;
};

export type SellerApplicationDoc = {
  _id: ObjectId;
  userId: ObjectId;
  applicant: { name: string; email: string };
  businessName: string;
  businessDescription: string;
  nidOrDocument: string;
  status: SellerStatus;
  rejectionReason?: string | null;
  reviewedBy: ObjectId | null;
  reviewedAt: Date | null;
  seed?: boolean;
  createdAt: Date;
};

export type NotificationDoc = { _id: ObjectId; userId: ObjectId; type: string; message: string; link: string; read: boolean; createdAt: Date };
