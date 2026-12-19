import { z } from "zod";
import { SELLER_STATUSES } from "../../types/index.js";

export const applySchema = z.object({
  businessName: z.string({ error: "Give your shop a name" }).trim().min(2, "The shop name needs at least 2 characters").max(60),
  businessDescription: z.string({ error: "Tell us what you sell" }).trim().min(30, "Describe what you sell in at least 30 characters").max(600),
  nidOrDocument: z.url({ error: "Upload a photo of your NID or another ID document" }),
});

export const reviewSchema = z
  .object({ decision: z.enum(["approve", "reject"], { error: "Choose approve or reject" }), reason: z.string().trim().max(300).optional() })
  .refine((value) => value.decision === "approve" || (value.reason?.length ?? 0) >= 10, { message: "Give a reason of at least 10 characters", path: ["reason"] });

export const applicationListSchema = z.object({
  status: z.enum(SELLER_STATUSES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).default(10).catch(10),
});
