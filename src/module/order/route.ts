import { Router } from "express";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";
import { verifySeller } from "../../middleware/verifySeller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyUser } from "../../middleware/verifyUser.js";
import { orderController } from "./controller.js";
import { cancelSchema, checkoutSchema, refundSchema, shipSchema } from "./validation.js";

const router = Router();

router.post("/checkout", verifyToken, verifyUser, validateRequest(checkoutSchema), orderController.checkout);
router.get("/mine", verifyToken, orderController.getMyOrders);
router.get("/sales", verifyToken, verifySeller, orderController.getMySales);
router.get("/admin/all", verifyToken, verifyAdmin, orderController.getAllOrders);
router.get("/:id", verifyToken, orderController.getOrder);
router.patch("/:id/cancel", verifyToken, validateRequest(cancelSchema), orderController.cancelOrder);
router.patch("/:id/ship", verifyToken, verifySeller, validateRequest(shipSchema), orderController.shipOrder);
router.patch("/:id/deliver", verifyToken, orderController.deliverOrder);
router.patch("/:id/refund", verifyToken, verifyAdmin, validateRequest(refundSchema), orderController.refund);

export const orderRoutes = router;
