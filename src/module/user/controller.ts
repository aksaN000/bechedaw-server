import type { Request, Response } from "express";
import type { Filter } from "mongodb";
import type { UserDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { toObjectId } from "../../utils/objectId.js";
import { pageMeta } from "../../utils/paging.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { notificationModel } from "../notification/model.js";
import { reviewModel } from "../review/model.js";
import { userModel } from "./model.js";
import { userListSchema } from "./validation.js";

async function getMe(req: Request, res: Response) {
  const user = await userModel.findById(toObjectId(req.user!.id)!);
  if (!user) throw new AppError(404, "Your account was not found");
  sendResponse(res, { message: "Your profile", data: user });
}

async function updateMe(req: Request, res: Response) {
  const id = toObjectId(req.user!.id)!;
  const { businessName, businessDescription, ...personal } = req.body;
  const isSeller = req.user!.role === "seller";
  if (!isSeller && (businessName !== undefined || businessDescription !== undefined)) throw new AppError(403, "Business details are for sellers");
  const user = await userModel.update(id, { ...personal, ...(isSeller ? { businessName, businessDescription } : {}) });
  if (!user) throw new AppError(404, "Your account was not found");
  if (isSeller) await userModel.syncSeller(user);
  sendResponse(res, { message: "Profile updated", data: user });
}

async function getUsers(req: Request, res: Response) {
  const query = userListSchema.parse(req.query);
  const filter: Filter<UserDoc> = {};
  if (query.role) filter.role = query.role;
  if (query.sellerStatus) filter.sellerStatus = query.sellerStatus;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }, { businessName: pattern }];
  }
  const { items, total } = await userModel.findMany(filter, (query.page - 1) * query.limit, query.limit);
  sendResponse(res, { message: "Users", data: { items, meta: pageMeta(query.page, query.limit, total) } });
}

async function getUser(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid user id");
  const user = await userModel.findById(id);
  if (!user) throw new AppError(404, "User not found");
  sendResponse(res, { message: "User", data: { ...user, ...(await userModel.activity(id)) } });
}

async function setBan(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid user id");
  if (req.params.id === req.user!.id) throw new AppError(400, "You cannot ban your own account");
  const target = await userModel.findById(id);
  if (!target) throw new AppError(404, "User not found");
  if (target.role === "admin") throw new AppError(403, "Admin accounts cannot be banned");
  const user = await userModel.update(id, { isBanned: req.body.isBanned });
  if (user) await userModel.syncSeller(user);
  sendResponse(res, { message: req.body.isBanned ? "The account is banned and its listings are hidden" : "The account is active again", data: user });
}

async function setSuspended(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid user id");
  const target = await userModel.findById(id);
  if (!target || target.role !== "seller" || target.sellerStatus !== "approved") throw new AppError(409, "Only approved sellers can be suspended");
  const { suspended, reason } = req.body;
  const user = await userModel.update(id, { sellerSuspended: suspended, suspendReason: suspended ? reason : null });
  if (user) await userModel.syncSeller(user);
  await notificationModel.notify(
    id,
    suspended ? "shop_suspended" : "shop_restored",
    suspended ? `Your shop is suspended and your listings are hidden: ${reason}. You can still ship orders that were already paid.` : "Your shop is open again and your listings are back on Bechedaw.",
    "/dashboard/seller",
  );
  sendResponse(res, { message: suspended ? "The shop is suspended and its listings are hidden" : "The shop is open again", data: user });
}

async function promote(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid user id");
  const target = await userModel.findById(id);
  if (!target) throw new AppError(404, "User not found");
  if (target.role === "admin") throw new AppError(400, "An admin cannot become a seller");
  if (target.role === "seller" && target.sellerStatus === "approved") throw new AppError(409, "This account is already an approved seller");
  const user = await userModel.update(id, { role: "seller", sellerStatus: "approved" });
  await notificationModel.notify(id, "seller_approved", "You can now sell on Bechedaw. Create your first listing from the seller dashboard.", "/dashboard/seller");
  sendResponse(res, { message: `${target.name} is now a seller`, data: user });
}

async function getSellerProfile(req: Request, res: Response) {
  const id = toObjectId(req.params.id);
  const seller = id ? await userModel.findById(id) : null;
  if (!seller || seller.role !== "seller" || seller.sellerStatus !== "approved" || seller.isBanned || seller.sellerSuspended) throw new AppError(404, "This shop could not be found");
  const [score, stats] = await Promise.all([reviewModel.sellerScore(seller._id), userModel.sellerStats(seller._id)]);
  sendResponse(res, {
    message: "Seller",
    data: { _id: String(seller._id), name: seller.name, businessName: seller.businessName ?? null, businessDescription: seller.businessDescription ?? null, image: seller.profileImage ?? null, memberSince: seller.createdAt, rating: score, ...stats },
  });
}

async function getWishlist(req: Request, res: Response) {
  const ids = await userModel.wishlistIds(toObjectId(req.user!.id)!);
  const found = await userModel.wishlistListings(ids);
  const byId = new Map(found.map((listing) => [String(listing._id), listing]));
  sendResponse(res, { message: "Wishlist", data: [...ids].reverse().map((id) => byId.get(String(id))).filter(Boolean) });
}

async function getWishlistIds(req: Request, res: Response) {
  sendResponse(res, { message: "Wishlist ids", data: (await userModel.wishlistIds(toObjectId(req.user!.id)!)).map(String) });
}

async function addWishlist(req: Request, res: Response) {
  const listingId = toObjectId(req.params.listingId);
  if (!listingId) throw new AppError(400, "Invalid listing id");
  await userModel.addToWishlist(toObjectId(req.user!.id)!, listingId);
  sendResponse(res, { statusCode: 201, message: "Saved to your wishlist" });
}

async function removeWishlist(req: Request, res: Response) {
  const listingId = toObjectId(req.params.listingId);
  if (!listingId) throw new AppError(400, "Invalid listing id");
  await userModel.removeFromWishlist(toObjectId(req.user!.id)!, listingId);
  sendResponse(res, { message: "Removed from your wishlist" });
}

export const userController = { getSellerProfile, setSuspended, getMe, updateMe, getUsers, getUser, setBan, promote, getWishlist, getWishlistIds, addWishlist, removeWishlist };
