import { type Db, MongoClient } from "mongodb";

let clientPromise: Promise<MongoClient> | null = null;
let ready: Promise<Db> | null = null;
let db: Db | null = null;

function ensureIndexes(database: Db) {
  const c = (name: string) => database.collection(name);
  return Promise.all([
    c("categories").createIndex({ name: 1 }, { unique: true }),
    c("listings").createIndex({ status: 1, createdAt: -1 }),
    c("listings").createIndex({ sellerId: 1, createdAt: -1 }),
    c("listings").createIndex({ categoryId: 1, status: 1 }),
    c("orders").createIndex({ buyerId: 1, createdAt: -1 }),
    c("orders").createIndex({ sellerId: 1, createdAt: -1 }),
    c("payments").createIndex({ transactionId: 1 }, { unique: true }),
    c("payments").createIndex({ orderId: 1 }),
    c("payments").createIndex({ buyerId: 1, createdAt: -1 }),
    c("payments").createIndex({ sellerId: 1, createdAt: -1 }),
    c("orders").createIndex({ checkoutSessionId: 1 }, { sparse: true }),
    c("orders").createIndex({ status: 1, holdUntil: 1 }),
    c("reviews").createIndex({ orderId: 1 }, { unique: true }),
    c("reviews").createIndex({ sellerId: 1, createdAt: -1 }),
    c("sellerApplications").createIndex({ userId: 1, createdAt: -1 }),
    c("notifications").createIndex({ userId: 1, createdAt: -1 }),
  ]);
}

export function connectDB() {
  ready ??= (async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");
    clientPromise ??= new MongoClient(uri, { maxPoolSize: 10 }).connect();
    const client = await clientPromise;
    const database = client.db(process.env.DB_NAME ?? "bechedaw");
    await ensureIndexes(database);
    db = database;
    console.log(`MongoDB connected (${database.databaseName})`);
    return database;
  })().catch((error) => {
    clientPromise = null;
    ready = null;
    throw error;
  });
  return ready;
}

export function getDB() {
  if (!db) throw new Error("Database is not connected yet");
  return db;
}

export async function closeDB() {
  if (clientPromise) await (await clientPromise).close();
  clientPromise = null;
  ready = null;
  db = null;
}
