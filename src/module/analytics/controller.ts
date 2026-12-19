import type { Request, Response } from "express";
import { toObjectId } from "../../utils/objectId.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { analyticsModel } from "./model.js";

async function buyer(req: Request, res: Response) {
  sendResponse(res, { message: "Your overview", data: await analyticsModel.forBuyer(toObjectId(req.user!.id)!) });
}

async function seller(req: Request, res: Response) {
  sendResponse(res, { message: "Your shop overview", data: await analyticsModel.forSeller(toObjectId(req.user!.id)!) });
}

async function admin(_req: Request, res: Response) {
  sendResponse(res, { message: "Platform overview", data: await analyticsModel.forAdmin() });
}

export const analyticsController = { buyer, seller, admin };
