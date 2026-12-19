import { z } from "zod";

export const askSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "model"]), text: z.string().trim().min(1).max(800, "Keep each message under 800 characters") }))
    .min(1, "Ask something first")
    .max(14)
    .refine((list) => list.at(-1)?.role === "user", "The last message must be a question"),
  listingId: z.string().regex(/^[a-f\d]{24}$/i).nullish(),
});
export type AskInput = z.infer<typeof askSchema>;
