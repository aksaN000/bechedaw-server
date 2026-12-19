import { Router } from "express";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";
import { verifySeller } from "../../middleware/verifySeller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { analyticsController } from "./controller.js";

const router = Router();

router.get("/user", verifyToken, analyticsController.buyer);
router.get("/seller", verifyToken, verifySeller, analyticsController.seller);
router.get("/admin", verifyToken, verifyAdmin, analyticsController.admin);

export const analyticsRoutes = router;
