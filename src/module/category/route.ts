import { Router } from "express";
import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";
import { optionalUser, verifyToken } from "../../middleware/verifyToken.js";
import { categoryController } from "./controller.js";
import { categorySchema, categoryUpdateSchema } from "./validation.js";

const router = Router();

router.get("/", optionalUser, categoryController.getCategories);
router.get("/:slug", categoryController.getCategory);
router.post("/", verifyToken, verifyAdmin, validateRequest(categorySchema), categoryController.createCategory);
router.patch("/:id", verifyToken, verifyAdmin, validateRequest(categoryUpdateSchema), categoryController.updateCategory);
router.delete("/:id", verifyToken, verifyAdmin, categoryController.deleteCategory);

export const categoryRoutes = router;
