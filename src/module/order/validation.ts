import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "../../types/index.js";

export const checkoutSchema = z.object({
  listingId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid listing"),
  shippingAddress: z.object({
    name: z.string({ error: "Who should receive it?" }).trim().min(2, "Enter the receiver's name").max(60),
    phone: z.string({ error: "Enter a phone number" }).trim().regex(/^(\+?88)?01[3-9]\d{8}$/, "Use a Bangladeshi mobile number, like 01712345678"),
    address: z.string({ error: "Enter the address" }).trim().min(8, "Write the full address").max(200),
    city: z.string({ error: "Enter the city" }).trim().min(2, "Enter the city").max(40),
  }),
});

export const shipSchema = z.object({ note: z.string().trim().max(200).optional() });
export const cancelSchema = z.object({ reason: z.string().trim().max(300).optional() });
export const refundSchema = z.object({ reason: z.string({ error: "Give a reason for the refund" }).trim().min(10, "Give a reason of at least 10 characters").max(300) });

export const orderListSchema = z.object({
  search: z.string().trim().max(80).optional().catch(undefined),
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional().catch(undefined),
  from: z.coerce.date().optional().catch(undefined),
  to: z.coerce.date().optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).default(10).catch(10),
});
export type OrderListQuery = z.infer<typeof orderListSchema>;
