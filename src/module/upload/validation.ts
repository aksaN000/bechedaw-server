import { z } from "zod";

export const uploadSchema = z.object({
  image: z
    .string({ error: "Choose an image" })
    .regex(/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/, "Choose a PNG, JPG or WebP image")
    .refine((value) => value.length <= 7_000_000, "The image must be smaller than 5 MB"),
});
