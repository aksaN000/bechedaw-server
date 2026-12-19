import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import type { NotificationDoc } from "../../types/index.js";

const notifications = () => getDB().collection<NotificationDoc>("notifications");

function notify(userId: ObjectId, type: string, message: string, link: string) {
  return notifications().insertOne({ _id: new ObjectId(), userId, type, message, link, read: false, createdAt: new Date() });
}

function mine(userId: ObjectId) {
  return Promise.all([notifications().find({ userId }).sort({ createdAt: -1 }).limit(30).toArray(), notifications().countDocuments({ userId, read: false })]);
}

function markAllRead(userId: ObjectId) {
  return notifications().updateMany({ userId, read: false }, { $set: { read: true } });
}

export const notificationModel = { notify, mine, markAllRead };
