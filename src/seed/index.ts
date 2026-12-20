import "dotenv/config";
import { readFileSync } from "node:fs";
import { ObjectId } from "mongodb";
import { closeDB, connectDB, ensureIndexes } from "../config/db.js";
import type { CategoryDoc, Condition, ListingDoc, OrderDoc, OrderEvent, PaymentDoc, ReviewDoc, SellerApplicationDoc, UserDoc } from "../types/index.js";
import { BUYERS, CATEGORIES, CLOSERS, DEMO_EMAILS, FEATURED, ITEM_FACTS, KEEP_LIVE, LOCATIONS, NOTES, OPENERS, PENDING_SELLERS, PRICE_RANGE, REJECTED_SELLER, REVIEW_TEXT, SELLERS } from "./data.js";

type Photo = { category: string; title: string; image: string; sourcePage: string; license: string; author: string };

const photos: Photo[] = JSON.parse(readFileSync(new URL("./photos.json", import.meta.url), "utf8"));

let state = 20260814;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const DAY = 86_400_000;
const daysAgo = (days: number, hour = between(9, 21)) => new Date(Date.now() - days * DAY - hour * 3_600_000 + between(0, 59) * 60_000);
const emailOf = (name: string) => `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;
const avatar = (name: string) => `https://api.dicebear.com/9.x/initials/png?seed=${encodeURIComponent(name)}&backgroundColor=7b2340&textColor=e9b872`;

function priceFor(category: string, condition: Condition) {
  const [min, max] = PRICE_RANGE[category];
  const factor = { new: 0.85, "like-new": 0.7, refurbished: 0.55, used: 0.45 }[condition];
  const raw = min + (max - min) * Math.pow(random(), 1.6) * factor + min * 0.2;
  const step = raw > 20000 ? 500 : raw > 2000 ? 100 : 50;
  return Math.max(100, Math.round(raw / step) * step);
}

function describe(photo: Photo, condition: Condition) {
  const notes = [...NOTES[photo.category]].sort(() => random() - 0.5).slice(0, 2);
  return [pick(OPENERS[condition]), ...notes, pick(CLOSERS)].join(" ");
}

async function main() {
  const db = await connectDB();
  await ensureIndexes(db);
  const c = <T extends { _id: ObjectId }>(name: string) => db.collection<T>(name);

  const seedUsers = await c<UserDoc>("users").find({ seed: true }, { projection: { _id: 1 } }).toArray();
  await Promise.all([
    ...["categories", "listings", "orders", "payments", "reviews", "sellerApplications"].map((name) => db.collection(name).deleteMany({ seed: true })),
    db.collection("notifications").deleteMany({ userId: { $in: seedUsers.map((user) => user._id) } }),
  ]);
  await c<UserDoc>("users").deleteMany({ seed: true });

  const demo = {
    buyer: await c<UserDoc>("users").findOne({ email: DEMO_EMAILS.buyer }),
    seller: await c<UserDoc>("users").findOne({ email: DEMO_EMAILS.seller }),
    pending: await c<UserDoc>("users").findOne({ email: DEMO_EMAILS.pending }),
  };
  const demoIds = [demo.buyer, demo.seller, demo.pending].filter(Boolean).map((user) => user!._id);
  await db.collection("notifications").deleteMany({ userId: { $in: demoIds } });
  await db.collection("sellerApplications").deleteMany({ userId: { $in: demoIds } });

  const now = new Date();
  const categories: CategoryDoc[] = CATEGORIES.map((category, index) => ({
    _id: new ObjectId(),
    ...category,
    image: photos.find((photo) => photo.category === category.slug)?.image ?? "",
    isActive: true,
    seed: true,
    createdAt: daysAgo(200 - index),
  }));
  await c<CategoryDoc>("categories").insertMany(categories);
  const categoryOf = (slug: string) => categories.find((category) => category.slug === slug)!;

  const makeUser = (name: string, extra: Partial<UserDoc>, joined: number): UserDoc => ({
    _id: new ObjectId(),
    name,
    email: emailOf(name),
    profileImage: avatar(name),
    phone: `01${between(3, 9)}${String(between(10000000, 99999999))}`,
    address: pick(LOCATIONS),
    role: "user",
    sellerStatus: null,
    businessName: null,
    businessDescription: null,
    isBanned: false,
    wishlist: [],
    seed: true,
    createdAt: daysAgo(joined),
    updatedAt: daysAgo(Math.max(1, joined - 20)),
    ...extra,
  });

  const sellers = SELLERS.map((seller, index) => makeUser(seller.name, { role: "seller", sellerStatus: "approved", businessName: seller.businessName, businessDescription: seller.businessDescription }, 230 - index * 9));
  const buyers = BUYERS.map((name, index) => makeUser(name, {}, 210 - index * 12));
  const pendingPeople = PENDING_SELLERS.map((person, index) => makeUser(person.name, { role: index === 0 ? "seller" : "user", sellerStatus: "pending" }, 12 - index * 4));
  const rejectedPerson = makeUser(REJECTED_SELLER.name, {}, 40);
  buyers[7].isBanned = true;
  await c<UserDoc>("users").insertMany([...sellers, ...buyers, ...pendingPeople, rejectedPerson]);

  const admin = await c<UserDoc>("users").findOne({ role: "admin" });
  const applications: SellerApplicationDoc[] = [
    ...sellers.map((seller, index) => ({
      _id: new ObjectId(),
      userId: seller._id,
      applicant: { name: seller.name, email: seller.email },
      businessName: seller.businessName!,
      businessDescription: seller.businessDescription!,
      nidOrDocument: `NID 19${between(80, 99)} ${between(1000, 9999)} ${between(1000, 9999)}`,
      status: "approved" as const,
      rejectionReason: null,
      reviewedBy: admin?._id ?? null,
      reviewedAt: new Date(seller.createdAt.getTime() + between(1, 3) * DAY),
      seed: true,
      createdAt: new Date(seller.createdAt.getTime() + index * 3_600_000),
    })),
    ...PENDING_SELLERS.map((person, index) => ({
      _id: new ObjectId(),
      userId: pendingPeople[index]._id,
      applicant: { name: person.name, email: pendingPeople[index].email },
      businessName: person.businessName,
      businessDescription: person.businessDescription,
      nidOrDocument: person.nid,
      status: "pending" as const,
      rejectionReason: null,
      reviewedBy: null,
      reviewedAt: null,
      seed: true,
      createdAt: pendingPeople[index].createdAt,
    })),
    {
      _id: new ObjectId(),
      userId: rejectedPerson._id,
      applicant: { name: rejectedPerson.name, email: rejectedPerson.email },
      businessName: REJECTED_SELLER.businessName,
      businessDescription: REJECTED_SELLER.businessDescription,
      nidOrDocument: REJECTED_SELLER.nid,
      status: "rejected" as const,
      rejectionReason: REJECTED_SELLER.reason,
      reviewedBy: admin?._id ?? null,
      reviewedAt: daysAgo(37),
      seed: true,
      createdAt: daysAgo(39),
    },
  ];
  if (demo.pending) {
    await c<UserDoc>("users").updateOne({ _id: demo.pending._id }, { $set: { role: "seller", sellerStatus: "pending", businessName: null, businessDescription: null } });
    applications.push({ _id: new ObjectId(), userId: demo.pending._id, applicant: { name: demo.pending.name, email: demo.pending.email }, businessName: "Second Shelf", businessDescription: "Good used books and board games from my own collection and friends'.", nidOrDocument: "NID 1996 3021 8840", status: "pending", rejectionReason: null, reviewedBy: null, reviewedAt: null, seed: true, createdAt: daysAgo(2) });
  }
  if (demo.seller) {
    await c<UserDoc>("users").updateOne({ _id: demo.seller._id }, { $set: { role: "seller", sellerStatus: "approved", sellerSuspended: false, businessName: "Sadia's Home Corner", businessDescription: "A tidy mix of things from around the house, all checked before listing." } });
    applications.push({ _id: new ObjectId(), userId: demo.seller._id, applicant: { name: demo.seller.name, email: demo.seller.email }, businessName: "Sadia's Home Corner", businessDescription: "A tidy mix of things from around the house, all checked before listing.", nidOrDocument: "NID 1993 5512 0937", status: "approved", rejectionReason: null, reviewedBy: admin?._id ?? null, reviewedAt: daysAgo(118), seed: true, createdAt: daysAgo(120) });
  }
  await c<SellerApplicationDoc>("sellerApplications").insertMany(applications);

  const shopOwners: UserDoc[] = [...sellers];
  const demoSeller = demo.seller ? { ...demo.seller, businessName: "Sadia's Home Corner" } : null;
  const homeFor: Record<string, number> = { electronics: 0, furniture: 1, vehicles: 2, books: 3, fashion: 4, "home-appliances": 5, sports: 6, music: 7, kids: 1 };
  const conditions: Condition[] = ["used", "used", "like-new", "like-new", "new", "refurbished"];

  const products = photos.filter((photo) => photo.category !== "scene");
  const listings: ListingDoc[] = products.map((photo, index) => {
    const facts = ITEM_FACTS[photo.title];
    const condition = facts?.[1] ?? pick(conditions);
    const ownerIndex = demoSeller && index % 7 === 3 && !["vehicles", "music"].includes(photo.category) ? -1 : homeFor[photo.category];
    const owner = ownerIndex === -1 ? demoSeller! : shopOwners[ownerIndex];
    const category = categoryOf(photo.category);
    const created = daysAgo(between(3, 175));
    return {
      _id: new ObjectId(),
      title: photo.title,
      description: describe(photo, condition),
      images: [photo.image],
      price: facts?.[0] ?? priceFor(photo.category, condition),
      categoryId: category._id,
      category: { name: category.name, slug: category.slug },
      condition,
      location: owner.address && owner !== demoSeller ? owner.address : pick(LOCATIONS),
      sellerId: owner._id,
      seller: { name: owner.name, businessName: owner.businessName ?? null, image: owner.profileImage ?? null },
      sellerBanned: false,
      status: "approved",
      rejectionReason: null,
      isFeatured: false,
      views: between(12, 640),
      previousPrice: null,
      heldBy: null,
      holdUntil: null,
      seed: true,
      createdAt: created,
      updatedAt: created,
    };
  });

  const shuffled = [...listings].sort(() => random() - 0.5);
  const protectedTitle = (listing: ListingDoc) => KEEP_LIVE.includes(listing.title) || FEATURED.includes(listing.title);
  const order = [...shuffled.filter((listing) => !protectedTitle(listing)), ...shuffled.filter(protectedTitle)];
  const sold = order.slice(0, 16);
  order.slice(16, 22).forEach((listing) => Object.assign(listing, { status: "pending", views: 0, createdAt: daysAgo(between(0, 3)), updatedAt: daysAgo(0) }));
  order.slice(22, 24).forEach((listing) => Object.assign(listing, { status: "rejected", views: 0, rejectionReason: "The photo does not show the item clearly. Please add a closer, brighter photo." }));
  listings.filter((listing) => FEATURED.includes(listing.title)).forEach((listing) => (listing.isFeatured = true));
  order.slice(33, 38).forEach((listing) => {
    listing.previousPrice = Math.round((listing.price * 1.15) / 100) * 100;
  });
  sold.forEach((listing) => (listing.status = "sold"));

  const demoListings = listings.filter((listing) => demoSeller && listing.sellerId.equals(demoSeller._id) && !protectedTitle(listing));
  const demoOpen = demoListings.filter((listing) => listing.status === "approved");
  if (demoOpen[0]) Object.assign(demoOpen[0], { status: "pending", views: 0 });

  const orders: OrderDoc[] = [];
  const payments: PaymentDoc[] = [];
  const reviews: ReviewDoc[] = [];
  const buyerPool = buyers.filter((buyer) => !buyer.isBanned);

  function addOrder(listing: ListingDoc, buyer: UserDoc, status: OrderDoc["status"], placedDaysAgo: number, review?: number) {
    const placed = daysAgo(placedDaysAgo);
    if (listing.createdAt > placed) listing.createdAt = listing.updatedAt = new Date(placed.getTime() - between(2, 12) * DAY);
    const at = (hours: number) => new Date(placed.getTime() + hours * 3_600_000);
    const timeline: OrderEvent[] = [
      { status: "placed", at: placed, note: "Checkout started. The item is held for 30 minutes." },
      { status: "confirmed", at: at(0.1), note: `Paid ${listing.price} taka by card` },
    ];
    if (["shipped", "delivered", "refunded"].includes(status)) timeline.push({ status: "shipped", at: at(between(14, 40)), note: `Shipped: ${pick(["Sundarban Courier", "Pathao Courier", "Steadfast Courier", "RedX"])}, tracking ${between(100000, 999999)}` });
    if (status === "delivered") timeline.push({ status: "delivered", at: at(between(60, 110)), note: "The buyer received the item" });
    if (status === "refunded") timeline.push({ status: "refunded", at: at(between(60, 90)), note: "An admin refunded the payment: The item arrived damaged in transit." });
    const orderId = new ObjectId();
    const transactionId = `seed_pi_${orderId.toHexString().slice(-12)}`;
    orders.push({
      _id: orderId,
      buyerId: buyer._id,
      sellerId: listing.sellerId,
      listingId: listing._id,
      listing: { title: listing.title, image: listing.images[0], price: listing.price, condition: listing.condition },
      buyer: { name: buyer.name, email: buyer.email },
      seller: listing.seller,
      amount: listing.price,
      status,
      paymentStatus: status === "refunded" ? "refunded" : "paid",
      shippingAddress: { name: buyer.name, phone: buyer.phone ?? "01711000000", address: `House ${between(2, 90)}, Road ${between(1, 27)}`, city: (buyer.address ?? "Dhaka").split(", ").at(-1)! },
      checkoutSessionId: `seed_cs_${orderId.toHexString()}`,
      holdUntil: null,
      reviewed: Boolean(review),
      cancelReason: status === "refunded" ? "The item arrived damaged in transit." : null,
      timeline: review ? [...timeline, { status: "reviewed", at: at(130), note: "The buyer left a review" }] : timeline,
      seed: true,
      createdAt: placed,
      updatedAt: timeline.at(-1)!.at,
    });
    payments.push({
      _id: new ObjectId(),
      orderId,
      buyerId: buyer._id,
      sellerId: listing.sellerId,
      listingTitle: listing.title,
      transactionId,
      amount: listing.price,
      method: "card",
      status: status === "refunded" ? "refunded" : "paid",
      refundId: status === "refunded" ? `seed_re_${orderId.toHexString().slice(-10)}` : null,
      refundedAt: status === "refunded" ? at(90) : null,
      gatewayResponse: { sample: true },
      seed: true,
      createdAt: at(0.1),
    });
    if (review) {
      reviews.push({
        _id: new ObjectId(),
        orderId,
        reviewerId: buyer._id,
        reviewer: { name: buyer.name, image: buyer.profileImage ?? null },
        sellerId: listing.sellerId,
        listingId: listing._id,
        listing: { title: listing.title, image: listing.images[0] },
        rating: review,
        comment: pick(REVIEW_TEXT[review]),
        seed: true,
        createdAt: at(130),
      });
    }
  }

  const ratings = [5, 5, 5, 4, 5, 4, 3, 5, 4, 5, 2];
  sold.forEach((listing, index) => {
    const placedDaysAgo = Math.max(2, Math.floor((Date.now() - listing.createdAt.getTime()) / DAY) - between(1, 10));
    const status: OrderDoc["status"] = index < 11 ? "delivered" : index < 13 ? "shipped" : "confirmed";
    const placed = status === "delivered" ? Math.max(8, placedDaysAgo) : between(1, 4);
    addOrder(listing, buyerPool[index % buyerPool.length], status, placed, status === "delivered" && index < 10 ? ratings[index] : undefined);
  });

  const refunded = order[38];
  if (refunded) addOrder(refunded, buyerPool[2], "refunded", 25);

  if (demo.buyer) {
    const choices = order.slice(39, 42);
    if (choices[0]) {
      choices[0].status = "sold";
      addOrder(choices[0], demo.buyer, "delivered", 30, 5);
    }
    if (choices[1]) {
      choices[1].status = "sold";
      addOrder(choices[1], demo.buyer, "delivered", 9);
    }
    if (choices[2]) {
      choices[2].status = "sold";
      addOrder(choices[2], demo.buyer, "shipped", 2);
    }
    const saved = order.slice(42, 47).filter((listing) => listing.status === "approved").map((listing) => listing._id);
    await c<UserDoc>("users").updateOne({ _id: demo.buyer._id }, { $set: { wishlist: saved, phone: demo.buyer.phone ?? "01711223344", address: demo.buyer.address ?? "House 14, Road 9, Dhanmondi, Dhaka" } });
  }
  const demoForSale = demoListings.filter((listing) => listing.status === "approved" && !listing.isFeatured);
  if (demoForSale[0]) {
    demoForSale[0].status = "sold";
    addOrder(demoForSale[0], buyerPool[4], "confirmed", 1);
  }
  if (demoForSale[1]) {
    demoForSale[1].status = "sold";
    addOrder(demoForSale[1], buyerPool[5], "delivered", 21, 5);
  }

  for (const buyer of buyerPool.slice(0, 6)) {
    buyer.wishlist = order.slice(47, 60).filter((listing) => listing.status === "approved" && random() < 0.35).map((listing) => listing._id);
    if (buyer.wishlist.length) await c<UserDoc>("users").updateOne({ _id: buyer._id }, { $set: { wishlist: buyer.wishlist } });
  }

  await c<ListingDoc>("listings").insertMany(listings);
  if (orders.length) await c<OrderDoc>("orders").insertMany(orders);
  if (payments.length) await c<PaymentDoc>("payments").insertMany(payments);
  if (reviews.length) await c<ReviewDoc>("reviews").insertMany(reviews);

  const notifications = [];
  if (demo.buyer) {
    notifications.push({ _id: new ObjectId(), userId: demo.buyer._id, type: "order_shipped", message: "Your latest order is on its way.", link: "/dashboard/user/orders", read: false, createdAt: daysAgo(1) });
    const drop = order.slice(33, 38).find((listing) => listing.status === "approved");
    if (drop) notifications.push({ _id: new ObjectId(), userId: demo.buyer._id, type: "price_drop", message: `"${drop.title}" dropped from ${drop.previousPrice} to ${drop.price} taka.`, link: `/listings/${String(drop._id)}`, read: false, createdAt: daysAgo(0) });
  }
  if (demoSeller) notifications.push({ _id: new ObjectId(), userId: demoSeller._id, type: "order_new", message: "You have a new order to ship.", link: "/dashboard/seller/sales", read: false, createdAt: daysAgo(1) });
  if (notifications.length) await db.collection("notifications").insertMany(notifications);

  const count = (status: string) => listings.filter((listing) => listing.status === status).length;
  console.log(`Seeded ${categories.length} categories, ${listings.length} listings (${count("approved")} live, ${count("pending")} pending, ${count("sold")} sold), ${orders.length} orders, ${reviews.length} reviews, ${applications.length} applications.`);
  console.log(`Demo accounts linked: buyer ${demo.buyer ? "yes" : "no"}, seller ${demo.seller ? "yes" : "no"}, pending seller ${demo.pending ? "yes" : "no"}.`);
  await closeDB();
}

main().catch(async (error) => {
  console.error(error);
  await closeDB();
  process.exit(1);
});
