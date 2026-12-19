import type { Request, Response } from "express";
import type { Filter } from "mongodb";
import type { ReviewDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { toObjectId } from "../../utils/objectId.js";
import { pageMeta } from "../../utils/paging.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { notificationModel } from "../notification/model.js";
import { userModel } from "../user/model.js";
import { SHOWN, reviewModel } from "./model.js";
import { reviewListSchema } from "./validation.js";

async function createReview(req: Request, res: Response) {
  const orderId = toObjectId(req.body.orderId)!;
  const order = await reviewModel.findOrder(orderId);
  if (!order || String(order.buyerId) !== req.user!.id) throw new AppError(404, "This order could not be found");
  if (order.status !== "delivered") throw new AppError(409, "You can review an order once it has been delivered");
  const reviewer = await userModel.findById(order.buyerId);
  const data = await reviewModel.insert({
    orderId,
    reviewerId: order.buyerId,
    reviewer: { name: reviewer?.name ?? req.user!.name, image: reviewer?.profileImage ?? null },
    sellerId: order.sellerId,
    listingId: order.listingId,
    listing: { title: order.listing.title, image: order.listing.image },
    rating: req.body.rating,
    comment: req.body.comment,
    createdAt: new Date(),
  });
  if (!data) throw new AppError(409, "You have already reviewed this order");
  await reviewModel.markOrderReviewed(orderId);
  await notificationModel.notify(order.sellerId, "review_new", `${data.reviewer.name} gave "${order.listing.title}" ${data.rating} out of 5.`, "/dashboard/seller");
  sendResponse(res, { statusCode: 201, message: "Thank you. Your review is live.", data });
}

async function respondWithPage(req: Request, res: Response, base: Filter<ReviewDoc>, message: string) {
  const query = reviewListSchema.parse(req.query);
  const filter: Filter<ReviewDoc> = { ...base, ...(query.rating ? { rating: query.rating } : {}) };
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ comment: pattern }, { "reviewer.name": pattern }, { "listing.title": pattern }];
  }
  const { items, total } = await reviewModel.findMany(filter, (query.page - 1) * query.limit, query.limit);
  sendResponse(res, { message, data: { items, meta: pageMeta(query.page, query.limit, total) } });
}

async function getSellerReviews(req: Request, res: Response) {
  const sellerId = toObjectId(req.params.id);
  if (!sellerId) throw new AppError(400, "Invalid seller id");
  await respondWithPage(req, res, { sellerId, ...SHOWN }, "Seller reviews");
}

async function getSellerScore(req: Request, res: Response) {
  const sellerId = toObjectId(req.params.id);
  if (!sellerId) throw new AppError(400, "Invalid seller id");
  sendResponse(res, { message: "Seller rating", data: await reviewModel.sellerScore(sellerId) });
}

async function getRecent(_req: Request, res: Response) {
  sendResponse(res, { message: "Recent reviews", data: await reviewModel.recent(6) });
}

const getMyReviews = (req: Request, res: Response) => respondWithPage(req, res, { reviewerId: toObjectId(req.user!.id)! }, "Your reviews");
const getReceived = (req: Request, res: Response) => respondWithPage(req, res, { sellerId: toObjectId(req.user!.id)!, ...SHOWN }, "Reviews you received");
const getAllReviews = (req: Request, res: Response) => respondWithPage(req, res, {}, "All reviews");

async function removeReview(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid review id");
  const data = await reviewModel.remove(id, req.body.reason);
  if (!data) throw new AppError(404, "This review could not be found or was already removed");
  await notificationModel.notify(data.reviewerId, "review_removed", `Your review of "${data.listing.title}" was removed: ${req.body.reason}`, "/dashboard/user/reviews");
  sendResponse(res, { message: "Review removed", data });
}

export const reviewController = { createReview, getSellerReviews, getSellerScore, getRecent, getMyReviews, getReceived, getAllReviews, removeReview };
