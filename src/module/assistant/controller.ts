import type { Request, Response } from "express";
import { sendResponse } from "../../utils/sendResponse.js";
import { ask } from "./service.js";

async function askAssistant(req: Request, res: Response) {
  sendResponse(res, { message: "Assistant reply", data: await ask(req.body) });
}

export const assistantController = { askAssistant };
