import express, { Router } from "express";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { uploadController } from "./controller.js";
import { uploadSchema } from "./validation.js";

const router = Router();

router.post("/image", express.json({ limit: "8mb" }), rateLimit(20, 10 * 60_000, "Too many uploads. Please wait a few minutes and try again."), validateRequest(uploadSchema), uploadController.uploadImage);

export const uploadRoutes = router;
