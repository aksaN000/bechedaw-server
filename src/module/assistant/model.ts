import type { Filter, ObjectId, Sort } from "mongodb";
import { getDB } from "../../config/db.js";
import type { CategoryDoc, Condition, ListingDoc } from "../../types/index.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { LIVE } from "../listing/model.js";

const listings = () => getDB().collection<ListingDoc>("listings");
const SAFE = { title: 1, description: 1, price: 1, previousPrice: 1, condition: 1, location: 1, category: 1, seller: 1, images: { $slice: 1 }, views: 1, createdAt: 1, status: 1 } as const;

export type SearchInput = { query?: string; category?: string; condition?: Condition; minPrice?: number; maxPrice?: number; location?: string; sort?: "cheapest" | "newest" | "popular" };

const STOP = new Set(["the", "and", "for", "with", "under", "below", "above", "over", "near", "good", "cheap", "want", "need", "looking", "something", "some", "any", "taka", "tk", "bdt"]);

async function search(input: SearchInput) {
  const filter: Filter<ListingDoc> = { ...LIVE };
  const words = (input.query ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !STOP.has(word))
    .slice(0, 6);
  if (words.length) filter.$or = words.flatMap((word) => [{ title: new RegExp(escapeRegex(word), "i") }, { description: new RegExp(escapeRegex(word), "i") }, { "category.name": new RegExp(escapeRegex(word), "i") }]);
  if (input.category) filter["category.slug"] = input.category;
  if (input.condition) filter.condition = input.condition;
  if (input.location) filter.location = new RegExp(escapeRegex(input.location), "i");
  if (input.minPrice !== undefined || input.maxPrice !== undefined) filter.price = { ...(input.minPrice !== undefined ? { $gte: input.minPrice } : {}), ...(input.maxPrice !== undefined ? { $lte: input.maxPrice } : {}) };
  const sort: Sort = input.sort === "cheapest" ? { price: 1 } : input.sort === "popular" ? { views: -1 } : { createdAt: -1 };
  const rows = await listings().find(filter, { projection: SAFE }).sort(sort).limit(40).toArray();
  const score = (row: ListingDoc) => words.reduce((sum, word) => sum + (row.title.toLowerCase().includes(word) ? 3 : 0) + (row.category.name.toLowerCase().includes(word) ? 2 : 0) + (row.description.toLowerCase().includes(word) ? 1 : 0), 0);
  return (words.length ? [...rows].sort((a, b) => score(b) - score(a)) : rows).slice(0, 6);
}

const findLive = (ids: ObjectId[]) => listings().find({ ...LIVE, _id: { $in: ids } }, { projection: SAFE }).toArray();
const findOne = (id: ObjectId) => listings().findOne({ _id: id, status: { $in: ["approved", "active", "sold"] }, sellerBanned: { $ne: true } }, { projection: SAFE });

function categories() {
  return getDB()
    .collection<CategoryDoc>("categories")
    .aggregate<{ name: string; slug: string; live: number }>([
      { $match: { isActive: true } },
      { $lookup: { from: "listings", let: { id: "$_id" }, pipeline: [{ $match: { $expr: { $eq: ["$categoryId", "$$id"] }, ...LIVE } }, { $count: "n" }], as: "count" } },
      { $project: { _id: 0, name: 1, slug: 1, live: { $ifNull: [{ $first: "$count.n" }, 0] } } },
      { $sort: { name: 1 } },
    ])
    .toArray();
}

export const assistantModel = { search, findLive, findOne, categories };
