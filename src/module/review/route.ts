import { Router } from "express";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";
import { verifySeller } from "../../middleware/verifySeller.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { reviewController } from "./controller.js";
import { removeReviewSchema, reviewSchema } from "./validation.js";

const router = Router();

router.get("/recent", reviewController.getRecent);
router.get("/mine", verifyToken, reviewController.getMyReviews);
router.get("/received", verifyToken, verifySeller, reviewController.getReceived);
router.get("/admin/all", verifyToken, verifyAdmin, reviewController.getAllReviews);
router.get("/seller/:id", reviewController.getSellerReviews);
router.get("/seller/:id/score", reviewController.getSellerScore);
router.post("/", verifyToken, validateRequest(reviewSchema), reviewController.createReview);
router.patch("/:id/remove", verifyToken, verifyAdmin, validateRequest(removeReviewSchema), reviewController.removeReview);

export const reviewRoutes = router;
