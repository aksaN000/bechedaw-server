import type { Filter, ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { ListingDoc, OrderDoc, OrderEvent, UserDoc } from "../../types/index.js";

const orders = () => getDB().collection<OrderDoc>("orders");
const listings = () => getDB().collection<ListingDoc>("listings");

async function insert(doc: Omit<OrderDoc, "_id">) {
  const result = await orders().insertOne(doc as OrderDoc);
  return { ...doc, _id: result.insertedId };
}

const findById = (id: ObjectId) => orders().findOne({ _id: id });
const findBySession = (sessionId: string) => orders().findOne({ checkoutSessionId: sessionId });
const findUser = (id: ObjectId) => getDB().collection<UserDoc>("users").findOne({ _id: id });
const openCheckoutOf = (listingId: ObjectId, buyerId: ObjectId) => orders().findOne({ listingId, buyerId, status: "pending", holdUntil: { $gt: new Date() } });

function holdListing(listingId: ObjectId, buyerId: ObjectId, until: Date) {
  const now = new Date();
  return listings().findOneAndUpdate(
    {
      _id: listingId,
      status: { $in: ["approved", "active"] },
      sellerBanned: { $ne: true },
      $or: [{ holdUntil: null }, { holdUntil: { $exists: false } }, { holdUntil: { $lte: now } }, { heldBy: buyerId }],
    },
    { $set: { heldBy: buyerId, holdUntil: until } },
    { returnDocument: "after" },
  );
}

const releaseListing = (listingId: ObjectId, buyerId: ObjectId) => listings().updateOne({ _id: listingId, heldBy: buyerId }, { $set: { heldBy: null, holdUntil: null } });

const markListingSold = (listingId: ObjectId) =>
  listings().findOneAndUpdate({ _id: listingId, status: { $in: ["approved", "active"] } }, { $set: { status: "sold", isFeatured: false, heldBy: null, holdUntil: null, updatedAt: new Date() } }, { returnDocument: "after" });

const relistListing = (listingId: ObjectId) => listings().updateOne({ _id: listingId, status: "sold" }, { $set: { status: "approved", updatedAt: new Date() } });

function transition(id: ObjectId, from: Filter<OrderDoc>, set: Partial<OrderDoc>, event: OrderEvent) {
  return orders().findOneAndUpdate({ _id: id, ...from }, { $set: { ...set, updatedAt: new Date() }, $push: { timeline: event } }, { returnDocument: "after" });
}

const update = (id: ObjectId, set: Partial<OrderDoc>) => orders().updateOne({ _id: id }, { $set: { ...set, updatedAt: new Date() } });

async function expireStale() {
  const now = new Date();
  const stale = await orders().find({ status: "pending", holdUntil: { $lte: now } }, { projection: { _id: 1, listingId: 1, buyerId: 1 } }).toArray();
  if (!stale.length) return;
  await orders().updateMany(
    { _id: { $in: stale.map((order) => order._id) }, status: "pending" },
    { $set: { status: "cancelled", holdUntil: null, cancelReason: "The checkout time ran out before payment", updatedAt: now }, $push: { timeline: { status: "cancelled", at: now, note: "The 30 minute checkout ended without payment" } } },
  );
  await Promise.all(stale.map((order) => releaseListing(order.listingId, order.buyerId)));
}

async function findMany(filter: Filter<OrderDoc>, skip: number, limit: number) {
  const [items, total] = await Promise.all([orders().find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), orders().countDocuments(filter)]);
  return { items, total };
}

const reviewOf = (orderId: ObjectId) => getDB().collection("reviews").findOne({ orderId });
const paymentOf = (orderId: ObjectId) => getDB().collection("payments").find({ orderId }).sort({ createdAt: -1 }).limit(1).next();

export const orderModel = { insert, findById, findBySession, findUser, openCheckoutOf, holdListing, releaseListing, markListingSold, relistListing, transition, update, expireStale, findMany, reviewOf, paymentOf };
