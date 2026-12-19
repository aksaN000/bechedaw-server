import type { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { CategoryDoc, ListingDoc } from "../../types/index.js";

const categories = () => getDB().collection<CategoryDoc>("categories");
const listings = () => getDB().collection<ListingDoc>("listings");

function listWithCounts(onlyActive: boolean) {
  return categories()
    .aggregate([
      { $match: onlyActive ? { isActive: true } : {} },
      { $lookup: { from: "listings", let: { id: "$_id" }, pipeline: [{ $match: { $expr: { $eq: ["$categoryId", "$$id"] }, status: { $in: ["approved", "active"] }, sellerBanned: { $ne: true } } }, { $count: "n" }], as: "live" } },
      { $project: { name: 1, slug: 1, description: 1, image: 1, isActive: 1, createdAt: 1, listingCount: { $ifNull: [{ $first: "$live.n" }, 0] } } },
      { $sort: { listingCount: -1, name: 1 } },
    ])
    .toArray();
}

const findBySlug = (slug: string) => categories().findOne({ slug, isActive: true });
const findById = (id: ObjectId) => categories().findOne({ _id: id });
const nameTaken = (name: string, except?: ObjectId) => categories().countDocuments({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), ...(except ? { _id: { $ne: except } } : {}) }, { limit: 1 });

async function create(doc: Omit<CategoryDoc, "_id">) {
  const result = await categories().insertOne(doc as CategoryDoc);
  return { ...doc, _id: result.insertedId };
}

const update = (id: ObjectId, changes: Partial<CategoryDoc>) => categories().findOneAndUpdate({ _id: id }, { $set: changes }, { returnDocument: "after" });
const remove = (id: ObjectId) => categories().deleteOne({ _id: id });
const listingCount = (id: ObjectId) => listings().countDocuments({ categoryId: id });
const renameInListings = (id: ObjectId, name: string, slug: string) => listings().updateMany({ categoryId: id }, { $set: { category: { name, slug } } });

export const categoryModel = { listWithCounts, findBySlug, findById, nameTaken, create, update, remove, listingCount, renameInListings };
