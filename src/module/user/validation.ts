import { z } from "zod";
import { ROLES, SELLER_STATUSES } from "../../types/index.js";

const phone = z.string().trim().regex(/^(\+?88)?01[3-9]\d{8}$/, "Use a Bangladeshi mobile number, like 01712345678");

export const profileSchema = z
  .object({
    name: z.string().trim().min(2, "Your name needs at least 2 characters").max(60),
    profileImage: z.url({ error: "Use an uploaded image" }).nullable(),
    phone: phone.or(z.literal("")),
    address: z.string().trim().max(200),
    businessName: z.string().trim().min(2, "The business name needs at least 2 characters").max(60),
    businessDescription: z.string().trim().max(600),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Nothing to change");

export const userListSchema = z.object({
  search: z.string().trim().max(80).optional().catch(undefined),
  role: z.enum(ROLES).optional().catch(undefined),
  sellerStatus: z.enum(SELLER_STATUSES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).default(10).catch(10),
});

export const banSchema = z.object({ isBanned: z.boolean({ error: "Say whether the account is banned" }) });

export const suspendSchema = z
  .object({ suspended: z.boolean({ error: "Say whether the shop is suspended" }), reason: z.string().trim().max(200).optional() })
  .refine((value) => !value.suspended || (value.reason?.length ?? 0) >= 5, { message: "Give the seller a reason of at least 5 characters", path: ["reason"] });
