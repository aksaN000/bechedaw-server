import { Router } from "express";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { userController } from "./controller.js";
import { banSchema, profileSchema, suspendSchema } from "./validation.js";

const router = Router();

router.get("/sellers/:id", userController.getSellerProfile);
router.get("/me", verifyToken, userController.getMe);
router.patch("/me", verifyToken, validateRequest(profileSchema), userController.updateMe);
router.get("/me/wishlist", verifyToken, userController.getWishlist);
router.get("/me/wishlist/ids", verifyToken, userController.getWishlistIds);
router.post("/me/wishlist/:listingId", verifyToken, userController.addWishlist);
router.delete("/me/wishlist/:listingId", verifyToken, userController.removeWishlist);
router.get("/", verifyToken, verifyAdmin, userController.getUsers);
router.get("/:id", verifyToken, verifyAdmin, userController.getUser);
router.patch("/:id/ban", verifyToken, verifyAdmin, validateRequest(banSchema), userController.setBan);
router.patch("/:id/suspend", verifyToken, verifyAdmin, validateRequest(suspendSchema), userController.setSuspended);
router.patch("/:id/promote", verifyToken, verifyAdmin, userController.promote);

export const userRoutes = router;
