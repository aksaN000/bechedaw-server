import { z } from "zod";

export const reviewSchema = z.object({
  orderId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid order"),
  rating: z.number({ error: "Choose a rating" }).int().min(1, "Choose 1 to 5 stars").max(5, "Choose 1 to 5 stars"),
  comment: z.string({ error: "Write a few words" }).trim().min(10, "Write at least 10 characters").max(600, "Keep it under 600 characters"),
});

export const removeReviewSchema = z.object({ reason: z.string({ error: "Give a reason" }).trim().min(5, "Give a reason of at least 5 characters").max(200) });

export const reviewListSchema = z.object({
  search: z.string().trim().max(80).optional().catch(undefined),
  rating: z.coerce.number().int().min(1).max(5).optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  limit: z.coerce.number().int().min(1).max(50).default(10).catch(10),
});
