import type { Document, ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const TZ = "Asia/Dhaka";
const col = (name: string) => getDB().collection(name);
const KEPT: Document = { paymentStatus: "paid" };

type MonthRow = { _id: string; [key: string]: number | string };

function monthsBack(count: number) {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1), 1) - 6 * 3_600_000);
  const keys = Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1) + index, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  return { start, keys };
}

const monthKey = (field: string) => ({ $dateToString: { format: "%Y-%m", date: `$${field}`, timezone: TZ } });

function fillMonths(keys: string[], rows: MonthRow[], fields: string[]) {
  return keys.map((month) => {
    const row = rows.find((item) => item._id === month);
    return { month, ...Object.fromEntries(fields.map((field) => [field, Number(row?.[field] ?? 0)])) };
  });
}

async function monthly(collection: string, match: Document, dateField: string, fields: Record<string, Document>, count = 6) {
  const { start, keys } = monthsBack(count);
  const rows = await col(collection)
    .aggregate<MonthRow>([{ $match: { ...match, [dateField]: { $gte: start } } }, { $group: { _id: monthKey(dateField), ...fields } }, { $sort: { _id: 1 } }])
    .toArray();
  return fillMonths(keys, rows, Object.keys(fields));
}

async function orderTotals(match: Document) {
  const [row] = await col("orders")
    .aggregate<{ orders: number; revenue: number; pendingShipments: number; delivered: number }>([
      { $match: { ...match, paymentStatus: { $ne: "unpaid" } } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0] } },
          pendingShipments: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
          delivered: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
        },
      },
      { $project: { _id: 0 } },
    ])
    .toArray();
  return row ?? { orders: 0, revenue: 0, pendingShipments: 0, delivered: 0 };
}

async function listingStatus(match: Document) {
  const rows = await col("listings")
    .aggregate<{ _id: string; count: number }>([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { count: -1 } }])
    .toArray();
  const count = (status: string) => rows.find((row) => row._id === status)?.count ?? 0;
  return { active: count("approved") + count("active"), pending: count("pending"), sold: count("sold"), rejected: count("rejected"), total: rows.reduce((sum, row) => sum + row.count, 0) };
}

const recentOrders = (match: Document) =>
  col("orders")
    .find({ ...match, paymentStatus: { $ne: "unpaid" } }, { projection: { listing: 1, buyer: 1, seller: 1, amount: 1, status: 1, paymentStatus: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();

async function forBuyer(userId: ObjectId) {
  const [spend, statuses, wishlist, orders, reviews, trend] = await Promise.all([
    col("orders")
      .aggregate<{ orders: number; spent: number; refunded: number }>([
        { $match: { buyerId: userId, paymentStatus: { $ne: "unpaid" } } },
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            spent: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0] } },
            refunded: { $sum: { $cond: [{ $eq: ["$paymentStatus", "refunded"] }, "$amount", 0] } },
          },
        },
        { $project: { _id: 0 } },
      ])
      .toArray(),
    col("orders")
      .aggregate<{ status: string; count: number }>([{ $match: { buyerId: userId, paymentStatus: { $ne: "unpaid" } } }, { $group: { _id: "$status", count: { $sum: 1 } } }, { $project: { _id: 0, status: "$_id", count: 1 } }])
      .toArray(),
    col("users")
      .aggregate<{ count: number }>([{ $match: { _id: userId } }, { $project: { _id: 0, count: { $size: { $ifNull: ["$wishlist", []] } } } }])
      .toArray(),
    recentOrders({ buyerId: userId }),
    col("reviews").find({ reviewerId: userId }).sort({ createdAt: -1 }).limit(3).toArray(),
    monthly("orders", { buyerId: userId, ...KEPT }, "createdAt", { spent: { $sum: "$amount" }, orders: { $sum: 1 } }),
  ]);
  return { totals: { orders: spend[0]?.orders ?? 0, spent: spend[0]?.spent ?? 0, refunded: spend[0]?.refunded ?? 0, wishlist: wishlist[0]?.count ?? 0 }, statuses, recentOrders: orders, recentReviews: reviews, trend };
}

async function forSeller(sellerId: ObjectId) {
  const [listings, orders, rating, recent, trend, topListings] = await Promise.all([
    listingStatus({ sellerId }),
    orderTotals({ sellerId }),
    col("reviews")
      .aggregate<{ average: number; count: number }>([{ $match: { sellerId, removed: { $ne: true } } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }, { $project: { _id: 0, average: { $round: ["$average", 1] }, count: 1 } }])
      .toArray(),
    recentOrders({ sellerId }),
    monthly("orders", { sellerId, ...KEPT }, "createdAt", { revenue: { $sum: "$amount" }, orders: { $sum: 1 } }),
    col("listings").find({ sellerId }, { projection: { title: 1, views: 1, price: 1, status: 1, images: { $slice: 1 } } }).sort({ views: -1 }).limit(5).toArray(),
  ]);
  return { listings, orders, rating: rating[0] ?? { average: 0, count: 0 }, recentOrders: recent, trend, topListings };
}

async function forAdmin() {
  const [people, listings, orders, applications, listingTrend, orderTrend, approvalTrend, categories, topSellers, recent] = await Promise.all([
    col("users")
      .aggregate<{ _id: null; users: number; sellersApproved: number; sellersPending: number; admins: number; banned: number }>([
        {
          $group: {
            _id: null,
            users: { $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] } },
            sellersApproved: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "seller"] }, { $eq: ["$sellerStatus", "approved"] }] }, 1, 0] } },
            sellersPending: { $sum: { $cond: [{ $eq: ["$sellerStatus", "pending"] }, 1, 0] } },
            admins: { $sum: { $cond: [{ $eq: ["$role", "admin"] }, 1, 0] } },
            banned: { $sum: { $cond: [{ $eq: ["$isBanned", true] }, 1, 0] } },
          },
        },
      ])
      .toArray(),
    listingStatus({}),
    orderTotals({}),
    col("sellerApplications")
      .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }])
      .toArray(),
    monthly("listings", {}, "createdAt", { listings: { $sum: 1 } }),
    monthly("orders", { paymentStatus: { $ne: "unpaid" } }, "createdAt", { orders: { $sum: 1 }, revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0] } } }),
    monthly("sellerApplications", { status: { $ne: "pending" } }, "reviewedAt", {
      approved: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
      rejected: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
    }),
    col("categories")
      .aggregate([
        { $lookup: { from: "listings", localField: "_id", foreignField: "categoryId", as: "items" } },
        { $project: { name: 1, slug: 1, listings: { $size: "$items" }, live: { $size: { $filter: { input: "$items", cond: { $in: ["$$this.status", ["approved", "active"]] } } } } } },
        { $sort: { listings: -1, name: 1 } },
        { $limit: 8 },
      ])
      .toArray(),
    col("orders")
      .aggregate([
        { $match: KEPT },
        { $group: { _id: "$sellerId", orders: { $sum: 1 }, revenue: { $sum: "$amount" } } },
        { $lookup: { from: "listings", localField: "_id", foreignField: "sellerId", as: "items" } },
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "seller" } },
        { $unwind: "$seller" },
        { $project: { _id: 0, sellerId: "$_id", name: "$seller.name", businessName: "$seller.businessName", orders: 1, revenue: 1, listings: { $size: "$items" } } },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
      ])
      .toArray(),
    recentOrders({}),
  ]);
  const applicationCount = (status: string) => applications.find((row) => row._id === status)?.count ?? 0;
  const head = people[0];
  return {
    totals: {
      users: head?.users ?? 0,
      sellers: (head?.sellersApproved ?? 0) + (head?.sellersPending ?? 0),
      sellersApproved: head?.sellersApproved ?? 0,
      sellersPending: head?.sellersPending ?? 0,
      banned: head?.banned ?? 0,
      orders: orders.orders,
      revenue: orders.revenue,
      pendingShipments: orders.pendingShipments,
    },
    listings,
    applications: { pending: applicationCount("pending"), approved: applicationCount("approved"), rejected: applicationCount("rejected") },
    listingTrend,
    orderTrend,
    approvalTrend,
    categories,
    topSellers,
    recentOrders: recent,
  };
}

export const analyticsModel = { forBuyer, forSeller, forAdmin };
