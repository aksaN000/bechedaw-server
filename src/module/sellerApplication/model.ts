import type { Filter, ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { SellerApplicationDoc, UserDoc } from "../../types/index.js";

const applications = () => getDB().collection<SellerApplicationDoc>("sellerApplications");
const users = () => getDB().collection<UserDoc>("users");

const latestFor = (userId: ObjectId) => applications().findOne({ userId }, { sort: { createdAt: -1 } });
const findUser = (id: ObjectId) => users().findOne({ _id: id });

async function create(doc: Omit<SellerApplicationDoc, "_id">) {
  const result = await applications().insertOne(doc as SellerApplicationDoc);
  return { ...doc, _id: result.insertedId };
}

async function findMany(filter: Filter<SellerApplicationDoc>, skip: number, limit: number) {
  const [items, total] = await Promise.all([applications().find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), applications().countDocuments(filter)]);
  return { items, total };
}

const decide = (id: ObjectId, set: Partial<SellerApplicationDoc>) => applications().findOneAndUpdate({ _id: id, status: "pending" }, { $set: set }, { returnDocument: "after" });
const updateUser = (id: ObjectId, set: Partial<UserDoc>) => users().updateOne({ _id: id }, { $set: { ...set, updatedAt: new Date() } });

export const applicationModel = { latestFor, findUser, create, findMany, decide, updateUser };
