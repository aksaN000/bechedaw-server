import { Router } from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { notificationController } from "./controller.js";

const router = Router();

router.get("/", verifyToken, notificationController.getMine);
router.patch("/read", verifyToken, notificationController.readAll);

export const notificationRoutes = router;
