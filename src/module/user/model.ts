import type { Filter, ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { ListingDoc, OrderDoc, UserDoc } from "../../types/index.js";

const users = () => getDB().collection<UserDoc>("users");
const listings = () => getDB().collection<ListingDoc>("listings");
const orders = () => getDB().collection<OrderDoc>("orders");

const findById = (id: ObjectId) => users().findOne({ _id: id });
const update = (id: ObjectId, set: Partial<UserDoc>) => users().findOneAndUpdate({ _id: id }, { $set: { ...set, updatedAt: new Date() } }, { returnDocument: "after" });

function syncSeller(user: UserDoc) {
  return listings().updateMany({ sellerId: user._id }, { $set: { seller: { name: user.name, businessName: user.businessName ?? null, image: user.profileImage ?? null }, sellerBanned: Boolean(user.isBanned || user.sellerSuspended) } });
}

async function findMany(filter: Filter<UserDoc>, skip: number, limit: number) {
  const [items, total] = await Promise.all([users().find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), users().countDocuments(filter)]);
  return { items, total };
}

async function activity(id: ObjectId) {
  const [bought, sold, listingCount] = await Promise.all([
    orders().find({ buyerId: id }).sort({ createdAt: -1 }).limit(10).toArray(),
    orders().find({ sellerId: id }).sort({ createdAt: -1 }).limit(10).toArray(),
    listings().countDocuments({ sellerId: id }),
  ]);
  return { bought, sold, listingCount };
}

const wishlistIds = async (id: ObjectId) => (await users().findOne({ _id: id }, { projection: { wishlist: 1 } }))?.wishlist ?? [];
const addToWishlist = (id: ObjectId, listingId: ObjectId) => users().updateOne({ _id: id }, { $addToSet: { wishlist: listingId } });
const removeFromWishlist = (id: ObjectId, listingId: ObjectId) => users().updateOne({ _id: id }, { $pull: { wishlist: listingId } });
const wishlistListings = (ids: ObjectId[]) => listings().find({ _id: { $in: ids } }).toArray();

async function sellerStats(sellerId: ObjectId) {
  const [live, sold] = await Promise.all([
    listings().countDocuments({ sellerId, status: { $in: ["approved", "active"] } }),
    orders().countDocuments({ sellerId, status: "delivered" }),
  ]);
  return { liveListings: live, completedSales: sold };
}

export const userModel = { sellerStats, findById, update, syncSeller, findMany, activity, wishlistIds, addToWishlist, removeFromWishlist, wishlistListings };
