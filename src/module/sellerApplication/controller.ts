import type { Request, Response } from "express";
import type { Filter } from "mongodb";
import type { SellerApplicationDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { toObjectId } from "../../utils/objectId.js";
import { pageMeta } from "../../utils/paging.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { notificationModel } from "../notification/model.js";
import { applicationModel } from "./model.js";
import { applicationListSchema } from "./validation.js";

async function apply(req: Request, res: Response) {
  const userId = toObjectId(req.user!.id)!;
  if (req.user!.role === "admin") throw new AppError(400, "Admin accounts cannot apply to sell");
  if (req.user!.role === "seller" && req.user!.sellerStatus === "approved") throw new AppError(409, "You are already an approved seller");
  const latest = await applicationModel.latestFor(userId);
  if (latest?.status === "pending") throw new AppError(409, "Your application is already waiting for review");
  const data = await applicationModel.create({
    userId,
    applicant: { name: req.user!.name, email: req.user!.email },
    businessName: req.body.businessName,
    businessDescription: req.body.businessDescription,
    nidOrDocument: req.body.nidOrDocument,
    status: "pending",
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date(),
  });
  if (req.user!.role === "seller") await applicationModel.updateUser(userId, { sellerStatus: "pending" });
  sendResponse(res, { statusCode: 201, message: "Your application was sent. We usually reply within two days.", data });
}

async function getMine(req: Request, res: Response) {
  sendResponse(res, { message: "Your latest application", data: await applicationModel.latestFor(toObjectId(req.user!.id)!) });
}

async function getApplications(req: Request, res: Response) {
  const query = applicationListSchema.parse(req.query);
  const filter: Filter<SellerApplicationDoc> = query.status ? { status: query.status } : {};
  const { items, total } = await applicationModel.findMany(filter, (query.page - 1) * query.limit, query.limit);
  sendResponse(res, { message: "Seller applications", data: { items, meta: pageMeta(query.page, query.limit, total) } });
}

async function review(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid application id");
  const approve = req.body.decision === "approve";
  const application = await applicationModel.decide(id, {
    status: approve ? "approved" : "rejected",
    rejectionReason: approve ? null : req.body.reason,
    reviewedBy: toObjectId(req.user!.id),
    reviewedAt: new Date(),
  });
  if (!application) throw new AppError(409, "This application was already reviewed or does not exist");
  const user = await applicationModel.findUser(application.userId);
  if (approve) {
    await applicationModel.updateUser(application.userId, { role: "seller", sellerStatus: "approved", businessName: application.businessName, businessDescription: application.businessDescription });
    await notificationModel.notify(application.userId, "seller_approved", `Your seller application for ${application.businessName} was approved. You can list products now.`, "/dashboard/seller");
  } else {
    if (user?.role === "seller") await applicationModel.updateUser(application.userId, { sellerStatus: "rejected" });
    await notificationModel.notify(application.userId, "seller_rejected", `Your seller application was not approved: ${req.body.reason}`, "/dashboard/user/become-seller");
  }
  sendResponse(res, { message: approve ? "Application approved" : "Application rejected", data: application });
}

export const applicationController = { apply, getMine, getApplications, review };
