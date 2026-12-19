import { z } from "zod";

export const paymentListSchema = z.object({
  search: z.string().trim().max(80).optional().catch(undefined),
  status: z.enum(["paid", "failed", "refunded"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).default(10).catch(10),
});

export const confirmSchema = z.object({ session_id: z.string().regex(/^cs_[A-Za-z0-9_]+$/, "Invalid checkout session") });
