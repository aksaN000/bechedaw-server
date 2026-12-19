import { Router } from "express";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";
import { verifySeller } from "../../middleware/verifySeller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { paymentController } from "./controller.js";

const router = Router();

router.post("/webhook", paymentController.webhook);
router.get("/confirm", verifyToken, paymentController.confirm);
router.get("/mine", verifyToken, paymentController.getMyPayments);
router.get("/sales", verifyToken, verifySeller, paymentController.getSalesPayments);
router.get("/admin/all", verifyToken, verifyAdmin, paymentController.getAllPayments);

export const paymentRoutes = router;
