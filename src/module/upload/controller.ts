import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { sendResponse } from "../../utils/sendResponse.js";

async function uploadImage(req: Request, res: Response) {
  const key = process.env.IMGBB_API_KEY;
  if (!key) throw new AppError(503, "Image uploads are not set up yet");
  const image: string = req.body.image;
  const form = new FormData();
  form.append("image", image.slice(image.indexOf(",") + 1));
  const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, { method: "POST", body: form, signal: AbortSignal.timeout(30_000) }).catch(() => null);
  const body = (await response?.json().catch(() => null)) as { data?: { url?: string; display_url?: string } } | null;
  const url = body?.data?.display_url ?? body?.data?.url;
  if (!response?.ok || !url) throw new AppError(502, "The image could not be uploaded. Please try again.");
  sendResponse(res, { statusCode: 201, message: "Image uploaded", data: { url } });
}

export const uploadController = { uploadImage };
