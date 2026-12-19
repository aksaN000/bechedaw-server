import type { Filter, ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { OrderDoc, ReviewDoc } from "../../types/index.js";

const reviews = () => getDB().collection<ReviewDoc>("reviews");
export const SHOWN: Filter<ReviewDoc> = { removed: { $ne: true } };

async function insert(doc: Omit<ReviewDoc, "_id">) {
  try {
    const result = await reviews().insertOne(doc as ReviewDoc);
    return { ...doc, _id: result.insertedId };
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return null;
    throw error;
  }
}

const findById = (id: ObjectId) => reviews().findOne({ _id: id });
const remove = (id: ObjectId, reason: string) => reviews().findOneAndUpdate({ _id: id, ...SHOWN }, { $set: { removed: true, removedReason: reason } }, { returnDocument: "after" });

async function findMany(filter: Filter<ReviewDoc>, skip: number, limit: number) {
  const [items, total] = await Promise.all([reviews().find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), reviews().countDocuments(filter)]);
  return { items, total };
}

async function sellerScore(sellerId: ObjectId) {
  const [row] = await reviews()
    .aggregate<{ average: number; count: number; stars: number[] }>([
      { $match: { sellerId, ...SHOWN } },
      { $group: { _id: "$sellerId", average: { $avg: "$rating" }, count: { $sum: 1 }, stars: { $push: "$rating" } } },
      { $project: { _id: 0, average: { $round: ["$average", 1] }, count: 1, stars: 1 } },
    ])
    .toArray();
  const breakdown = [5, 4, 3, 2, 1].map((star) => ({ star, count: row?.stars.filter((value) => value === star).length ?? 0 }));
  return { average: row?.average ?? 0, count: row?.count ?? 0, breakdown };
}

const recent = (limit: number) => reviews().find({ ...SHOWN, rating: { $gte: 4 } }).sort({ createdAt: -1 }).limit(limit).toArray();

const findOrder = (id: ObjectId) => getDB().collection<OrderDoc>("orders").findOne({ _id: id });
const markOrderReviewed = (id: ObjectId) =>
  getDB()
    .collection<OrderDoc>("orders")
    .updateOne({ _id: id }, { $set: { reviewed: true, updatedAt: new Date() }, $push: { timeline: { status: "reviewed", at: new Date(), note: "The buyer left a review" } } });

export const reviewModel = { insert, findById, remove, findMany, sellerScore, recent, findOrder, markOrderReviewed };
