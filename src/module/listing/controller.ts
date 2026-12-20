import type { Request, Response } from "express";
import type { Filter, Sort } from "mongodb";
import type { ListingDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { toObjectId } from "../../utils/objectId.js";
import { pageMeta } from "../../utils/paging.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { notificationModel } from "../notification/model.js";
import { reviewModel } from "../review/model.js";
import { LIVE, listingModel } from "./model.js";
import { type ListQuery, listQuerySchema } from "./validation.js";

const SORT_MAP: Record<ListQuery["sort"], Sort> = {
  newest: { createdAt: -1, _id: -1 },
  "price-asc": { price: 1, _id: 1 },
  "price-desc": { price: -1, _id: -1 },
  popular: { views: -1, _id: -1 },
};

const CONTENT = ["title", "description", "images", "categoryId", "condition"] as const;

async function buildFilter(query: ListQuery, base: Filter<ListingDoc>) {
  const filter: Filter<ListingDoc> = { ...base };
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ title: pattern }, { description: pattern }];
  }
  if (query.category) {
    const category = await listingModel.findCategoryBySlug(query.category);
    if (!category) return null;
    filter.categoryId = category._id;
  }
  if (query.condition) filter.condition = query.condition;
  if (query.location) filter.location = new RegExp(escapeRegex(query.location), "i");
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = { ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}) };
  }
  if (query.featured) filter.isFeatured = true;
  if (query.seller) filter.sellerId = toObjectId(query.seller)!;
  return filter;
}

async function respondWithPage(res: Response, query: ListQuery, base: Filter<ListingDoc>, message: string) {
  const filter = await buildFilter(query, base);
  const { items, total } = filter ? await listingModel.findMany(filter, SORT_MAP[query.sort], (query.page - 1) * query.limit, query.limit) : { items: [], total: 0 };
  sendResponse(res, { message, data: { items, meta: pageMeta(query.page, query.limit, total) } });
}

async function getListings(req: Request, res: Response) {
  await respondWithPage(res, listQuerySchema.parse(req.query), LIVE, "Listings");
}

async function getStats(_req: Request, res: Response) {
  sendResponse(res, { message: "Marketplace numbers", data: await listingModel.stats() });
}

async function getMyListings(req: Request, res: Response) {
  const query = listQuerySchema.parse(req.query);
  await respondWithPage(res, query, { sellerId: toObjectId(req.user!.id)!, ...(query.status ? { status: query.status } : {}) }, "Your listings");
}

async function getAllForAdmin(req: Request, res: Response) {
  const query = listQuerySchema.parse(req.query);
  await respondWithPage(res, query, query.status ? { status: query.status } : {}, "All listings");
}

async function getListing(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid listing id");
  const listing = await listingModel.findById(id);
  const mine = listing && req.user && (String(listing.sellerId) === req.user.id || req.user.role === "admin");
  const visible = listing && !listing.sellerBanned && ["approved", "active", "sold"].includes(listing.status);
  if (!listing || (!visible && !mine)) throw new AppError(404, "This listing could not be found");
  const [seller, score, related] = await Promise.all([
    listingModel.findSeller(listing.sellerId),
    reviewModel.sellerScore(listing.sellerId),
    listingModel.related(listing),
    mine ? null : listingModel.addView(id),
  ]);
  sendResponse(res, {
    message: "Listing",
    data: {
      ...listing,
      sellerInfo: seller ? { _id: String(seller._id), name: seller.name, businessName: seller.businessName ?? null, image: seller.profileImage ?? null, memberSince: seller.createdAt, rating: score.average, reviews: score.count } : null,
      related,
    },
  });
}

async function createListing(req: Request, res: Response) {
  const sellerId = toObjectId(req.user!.id)!;
  const categoryId = toObjectId(req.body.categoryId)!;
  const [category, seller] = await Promise.all([listingModel.findActiveCategory(categoryId), listingModel.findSeller(sellerId)]);
  if (!category) throw new AppError(400, "Choose an active category");
  const now = new Date();
  const data = await listingModel.insert({
    ...req.body,
    categoryId,
    category: { name: category.name, slug: category.slug },
    sellerId,
    seller: { name: seller?.name ?? req.user!.name, businessName: seller?.businessName ?? null, image: seller?.profileImage ?? null },
    status: "pending",
    rejectionReason: null,
    isFeatured: false,
    views: 0,
    createdAt: now,
    updatedAt: now,
  });
  sendResponse(res, { statusCode: 201, message: "Listing sent for review. It goes live once an admin approves it.", data });
}

async function ownListing(req: Request) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid listing id");
  const listing = await listingModel.findById(id);
  if (!listing || String(listing.sellerId) !== req.user!.id) throw new AppError(404, "This listing could not be found");
  return listing;
}

async function updateListing(req: Request, res: Response) {
  const listing = await ownListing(req);
  if (listing.status === "sold") throw new AppError(409, "A sold listing cannot be edited");
  if (await listingModel.openCheckout(listing._id)) throw new AppError(409, "A buyer is paying for this item right now. Try again in a few minutes.");
  const changes: Partial<ListingDoc> = { ...req.body };
  if (req.body.categoryId) {
    const category = await listingModel.findActiveCategory(toObjectId(req.body.categoryId)!);
    if (!category) throw new AppError(400, "Choose an active category");
    Object.assign(changes, { categoryId: category._id, category: { name: category.name, slug: category.slug } });
  }
  const live = listing.status === "approved" || listing.status === "active";
  const contentChanged = CONTENT.some((field) => field in req.body);
  if (contentChanged || listing.status === "rejected") Object.assign(changes, { status: "pending", rejectionReason: null, isFeatured: false });
  const dropped = live && !contentChanged && req.body.price !== undefined && req.body.price < listing.price;
  if (dropped) changes.previousPrice = listing.price;
  const data = await listingModel.update(listing._id, changes);
  if (dropped) {
    const people = await listingModel.savers(listing._id);
    await Promise.all(people.map((person) => notificationModel.notify(person._id, "price_drop", `"${listing.title}" dropped from ${listing.price} to ${req.body.price} taka.`, `/listings/${String(listing._id)}`)));
  }
  sendResponse(res, { message: changes.status === "pending" ? "Saved. The listing goes back for review." : "Listing updated", data });
}

async function deleteListing(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid listing id");
  const listing = await listingModel.findById(id);
  const admin = req.user!.role === "admin";
  if (!listing || (!admin && String(listing.sellerId) !== req.user!.id)) throw new AppError(404, "This listing could not be found");
  if (await listingModel.openCheckout(id)) throw new AppError(409, "A buyer is paying for this item right now. Try again in a few minutes.");
  await listingModel.remove(id);
  if (admin && String(listing.sellerId) !== req.user!.id) {
    const reason = typeof req.body?.reason === "string" && req.body.reason.trim() ? `: ${req.body.reason.trim()}` : ".";
    await notificationModel.notify(listing.sellerId, "listing_removed", `"${listing.title}" was removed by an admin${reason}`, "/dashboard/seller/listings");
  }
  sendResponse(res, { message: "Listing deleted. Orders that were already placed keep their details." });
}

async function reviewListing(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid listing id");
  const listing = await listingModel.findById(id);
  if (!listing) throw new AppError(404, "This listing could not be found");
  if (listing.status === "sold") throw new AppError(409, "A sold listing cannot be reviewed again");
  const approve = req.body.decision === "approve";
  const data = await listingModel.update(id, approve ? { status: "approved", rejectionReason: null } : { status: "rejected", rejectionReason: req.body.reason, isFeatured: false });
  await notificationModel.notify(
    listing.sellerId,
    approve ? "listing_approved" : "listing_rejected",
    approve ? `"${listing.title}" is live on Bechedaw.` : `"${listing.title}" was not approved: ${req.body.reason}`,
    approve ? `/listings/${String(id)}` : `/dashboard/seller/listings/${String(id)}/edit`,
  );
  sendResponse(res, { message: approve ? "Listing approved" : "Listing rejected", data });
}

async function featureListing(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid listing id");
  const listing = await listingModel.findById(id);
  if (!listing) throw new AppError(404, "This listing could not be found");
  if (req.body.isFeatured && listing.status !== "approved" && listing.status !== "active") throw new AppError(409, "Only live listings can be featured");
  const data = await listingModel.update(id, { isFeatured: req.body.isFeatured });
  sendResponse(res, { message: req.body.isFeatured ? "Listing featured" : "Listing no longer featured", data });
}

export const listingController = { getStats, getListings, getMyListings, getAllForAdmin, getListing, createListing, updateListing, deleteListing, reviewListing, featureListing };
