import { z } from "zod";
import { CONDITIONS, LISTING_STATUSES } from "../../types/index.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Choose a category");

export const listingSchema = z.object({
  title: z.string({ error: "Give the listing a title" }).trim().min(5, "The title needs at least 5 characters").max(80, "Keep the title under 80 characters"),
  description: z.string({ error: "Describe the item" }).trim().min(20, "Describe the item in at least 20 characters").max(2000),
  images: z.array(z.url({ error: "Each image must be an uploaded photo" })).min(1, "Add at least one photo").max(6, "You can add up to 6 photos"),
  price: z.number({ error: "Enter a price" }).int("Use a whole number of taka").min(100, "The price must be at least 100 taka").max(10_000_000, "The price is too high"),
  categoryId: objectId,
  condition: z.enum(CONDITIONS, { error: "Choose the condition" }),
  location: z.string({ error: "Say where the item is" }).trim().min(2, "Say where the item is").max(60),
});

export const listingUpdateSchema = listingSchema.partial().refine((value) => Object.keys(value).length > 0, "Nothing to change");

export const SORTS = ["newest", "price-asc", "price-desc", "popular"] as const;

export const listQuerySchema = z.object({
  search: z.string().trim().max(80).optional().catch(undefined),
  category: z.string().trim().max(60).optional().catch(undefined),
  condition: z.enum(CONDITIONS).optional().catch(undefined),
  location: z.string().trim().max(60).optional().catch(undefined),
  minPrice: z.coerce.number().int().min(0).optional().catch(undefined),
  maxPrice: z.coerce.number().int().min(0).optional().catch(undefined),
  featured: z.enum(["true"]).optional().catch(undefined),
  seller: z.string().regex(/^[a-f\d]{24}$/i).optional().catch(undefined),
  status: z.enum(LISTING_STATUSES).optional().catch(undefined),
  sort: z.enum(SORTS).default("newest").catch("newest"),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(48).default(12).catch(12),
});
export type ListQuery = z.infer<typeof listQuerySchema>;

export const reviewListingSchema = z
  .object({ decision: z.enum(["approve", "reject"], { error: "Choose approve or reject" }), reason: z.string().trim().max(300).optional() })
  .refine((value) => value.decision === "approve" || (value.reason?.length ?? 0) >= 10, { message: "Give a reason of at least 10 characters", path: ["reason"] });

export const featureSchema = z.object({ isFeatured: z.boolean({ error: "Say whether the listing is featured" }) });
