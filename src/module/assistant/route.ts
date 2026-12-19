import { Router } from "express";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { optionalUser } from "../../middleware/verifyToken.js";
import { assistantController } from "./controller.js";
import { askSchema } from "./validation.js";

const router = Router();

router.post("/", optionalUser, rateLimit(20, 10 * 60_000, "You have asked a lot in a short time. Please wait a few minutes."), validateRequest(askSchema), assistantController.askAssistant);

export const assistantRoutes = router;
