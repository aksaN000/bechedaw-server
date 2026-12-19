import type { Filter, ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { PaymentDoc } from "../../types/index.js";

const payments = () => getDB().collection<PaymentDoc>("payments");

async function record(doc: Omit<PaymentDoc, "_id">) {
  try {
    const result = await payments().insertOne(doc as PaymentDoc);
    return { ...doc, _id: result.insertedId };
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return null;
    throw error;
  }
}

const findForOrder = (orderId: ObjectId) => payments().findOne({ orderId, status: { $in: ["paid", "refunded"] } });
const markRefunded = (id: ObjectId, refundId: string | null) => payments().updateOne({ _id: id }, { $set: { status: "refunded", refundId, refundedAt: new Date() } });

async function findMany(filter: Filter<PaymentDoc>, skip: number, limit: number) {
  const [items, total, sums] = await Promise.all([
    payments().find(filter, { projection: { gatewayResponse: 0 } }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    payments().countDocuments(filter),
    payments()
      .aggregate<{ _id: string; amount: number }>([{ $match: filter }, { $group: { _id: "$status", amount: { $sum: "$amount" } } }])
      .toArray(),
  ]);
  return { items, total, sums };
}

export const paymentModel = { record, findForOrder, markRefunded, findMany };
