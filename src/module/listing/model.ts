import type { Filter, ObjectId, Sort } from "mongodb";
import { getDB } from "../../config/db.js";
import type { CategoryDoc, ListingDoc, OrderDoc, UserDoc } from "../../types/index.js";

const listings = () => getDB().collection<ListingDoc>("listings");

export const LIVE: Filter<ListingDoc> = { status: { $in: ["approved", "active"] }, sellerBanned: { $ne: true } };

async function findMany(filter: Filter<ListingDoc>, sort: Sort, skip: number, limit: number) {
  const [items, total] = await Promise.all([listings().find(filter).sort(sort).skip(skip).limit(limit).toArray(), listings().countDocuments(filter)]);
  return { items, total };
}

const findById = (id: ObjectId) => listings().findOne({ _id: id });

async function insert(doc: Omit<ListingDoc, "_id">) {
  const result = await listings().insertOne(doc as ListingDoc);
  return { ...doc, _id: result.insertedId };
}

const update = (id: ObjectId, changes: Partial<ListingDoc>) => listings().findOneAndUpdate({ _id: id }, { $set: { ...changes, updatedAt: new Date() } }, { returnDocument: "after" });
const remove = (id: ObjectId) => listings().deleteOne({ _id: id });
const addView = (id: ObjectId) => listings().updateOne({ _id: id }, { $inc: { views: 1 } });

const related = (listing: ListingDoc) => listings().find({ ...LIVE, categoryId: listing.categoryId, _id: { $ne: listing._id } }).sort({ views: -1 }).limit(4).toArray();

async function stats() {
  const [live, sellers] = await Promise.all([listings().countDocuments(LIVE), getDB().collection<UserDoc>("users").countDocuments({ role: "seller", sellerStatus: "approved", isBanned: { $ne: true }, sellerSuspended: { $ne: true } })]);
  return { live, sellers };
}

const findCategoryBySlug = (slug: string) => getDB().collection<CategoryDoc>("categories").findOne({ slug });
const findActiveCategory = (id: ObjectId) => getDB().collection<CategoryDoc>("categories").findOne({ _id: id, isActive: true });
const findSeller = (id: ObjectId) => getDB().collection<UserDoc>("users").findOne({ _id: id });
const openCheckout = (listingId: ObjectId) => getDB().collection<OrderDoc>("orders").countDocuments({ listingId, status: "pending", holdUntil: { $gt: new Date() } }, { limit: 1 });
const savers = (listingId: ObjectId) => getDB().collection<UserDoc>("users").find({ wishlist: listingId }, { projection: { _id: 1 } }).toArray();

export const listingModel = { stats, findMany, findById, insert, update, remove, addView, related, findCategoryBySlug, findActiveCategory, findSeller, openCheckout, savers };
