import { z } from "zod";

export const categorySchema = z.object({
  name: z.string({ error: "Give the category a name" }).trim().min(2, "The name needs at least 2 characters").max(40),
  description: z.string().trim().max(240).default(""),
  image: z.url({ error: "Use an image link that starts with http" }).or(z.literal("")).default(""),
  isActive: z.boolean().default(true),
});

export const categoryUpdateSchema = categorySchema.partial().refine((value) => Object.keys(value).length > 0, "Nothing to change");
