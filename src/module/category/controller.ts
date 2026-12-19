import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { toObjectId } from "../../utils/objectId.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { slugify } from "../../utils/slugify.js";
import { categoryModel } from "./model.js";

async function getCategories(req: Request, res: Response) {
  const all = req.user?.role === "admin" && req.query.all === "true";
  sendResponse(res, { message: "Categories", data: await categoryModel.listWithCounts(!all) });
}

async function getCategory(req: Request, res: Response) {
  const category = await categoryModel.findBySlug(String(req.params.slug));
  if (!category) throw new AppError(404, "This category could not be found");
  sendResponse(res, { message: "Category", data: category });
}

async function createCategory(req: Request, res: Response) {
  if (await categoryModel.nameTaken(req.body.name)) throw new AppError(409, "A category with this name already exists");
  const data = await categoryModel.create({ ...req.body, slug: slugify(req.body.name), createdAt: new Date() });
  sendResponse(res, { statusCode: 201, message: "Category created", data });
}

async function updateCategory(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid category id");
  if (req.body.name && (await categoryModel.nameTaken(req.body.name, id))) throw new AppError(409, "A category with this name already exists");
  const changes = { ...req.body, ...(req.body.name ? { slug: slugify(req.body.name) } : {}) };
  const data = await categoryModel.update(id, changes);
  if (!data) throw new AppError(404, "This category could not be found");
  if (req.body.name) await categoryModel.renameInListings(id, data.name, data.slug);
  sendResponse(res, { message: "Category updated", data });
}

async function deleteCategory(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid category id");
  const count = await categoryModel.listingCount(id);
  if (count > 0) throw new AppError(409, `This category has ${count} listing${count === 1 ? "" : "s"}, so it cannot be deleted. Turn it off instead.`);
  const result = await categoryModel.remove(id);
  if (!result.deletedCount) throw new AppError(404, "This category could not be found");
  sendResponse(res, { message: "Category deleted" });
}

export const categoryController = { getCategories, getCategory, createCategory, updateCategory, deleteCategory };
