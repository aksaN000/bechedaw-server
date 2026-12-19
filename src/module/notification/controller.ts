import type { Request, Response } from "express";
import { toObjectId } from "../../utils/objectId.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { notificationModel } from "./model.js";

async function getMine(req: Request, res: Response) {
  const [items, unread] = await notificationModel.mine(toObjectId(req.user!.id)!);
  sendResponse(res, { message: "Notifications", data: { items, unread } });
}

async function readAll(req: Request, res: Response) {
  await notificationModel.markAllRead(toObjectId(req.user!.id)!);
  sendResponse(res, { message: "All caught up" });
}

export const notificationController = { getMine, readAll };
