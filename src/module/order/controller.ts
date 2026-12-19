import type { Request, Response } from "express";
import type { Filter } from "mongodb";
import { env } from "../../config/env.js";
import type { OrderDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { toObjectId } from "../../utils/objectId.js";
import { pageMeta } from "../../utils/paging.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { stripe } from "../../utils/stripe.js";
import { listingModel } from "../listing/model.js";
import { notificationModel } from "../notification/model.js";
import { orderModel } from "./model.js";
import { expireSession, orderService, refundOrder } from "./service.js";
import { type OrderListQuery, orderListSchema } from "./validation.js";

const HOLD_MINUTES = 31;

async function checkout(req: Request, res: Response) {
  const buyerId = toObjectId(req.user!.id)!;
  const listingId = toObjectId(req.body.listingId)!;
  await orderModel.expireStale();
  const listing = await listingModel.findById(listingId);
  if (!listing) throw new AppError(404, "This listing could not be found");
  if (String(listing.sellerId) === req.user!.id) throw new AppError(400, "You cannot buy your own listing");
  if (listing.status === "sold") throw new AppError(409, "Sorry, this item has already been sold");

  const earlier = await orderModel.openCheckoutOf(listingId, buyerId);
  if (earlier) {
    await expireSession(earlier.checkoutSessionId);
    await orderModel.transition(earlier._id, { status: "pending" }, { status: "cancelled", holdUntil: null, cancelReason: "A new checkout was started" }, { status: "cancelled", at: new Date(), note: "Replaced by a new checkout" });
  }

  const holdUntil = new Date(Date.now() + HOLD_MINUTES * 60_000);
  const held = await orderModel.holdListing(listingId, buyerId, holdUntil);
  if (!held) throw new AppError(409, "Someone else is buying this item right now. If they do not pay within 30 minutes it opens up again.");

  const buyer = await orderModel.findUser(buyerId);
  const now = new Date();
  const order = await orderModel.insert({
    buyerId,
    sellerId: held.sellerId,
    listingId,
    listing: { title: held.title, image: held.images[0] ?? "", price: held.price, condition: held.condition },
    buyer: { name: buyer?.name ?? req.user!.name, email: buyer?.email ?? req.user!.email },
    seller: held.seller,
    amount: held.price,
    status: "pending",
    paymentStatus: "unpaid",
    shippingAddress: req.body.shippingAddress,
    checkoutSessionId: null,
    holdUntil,
    reviewed: false,
    timeline: [{ status: "placed", at: now, note: "Checkout started. The item is held for 30 minutes." }],
    createdAt: now,
    updatedAt: now,
  });

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      customer_email: order.buyer.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "bdt",
            unit_amount: order.amount * 100,
            product_data: { name: order.listing.title, ...(order.listing.image.startsWith("https://") ? { images: [order.listing.image] } : {}) },
          },
        },
      ],
      metadata: { orderId: String(order._id), listingId: String(listingId) },
      expires_at: Math.floor(holdUntil.getTime() / 1000),
      success_url: `${env.clientUrl()}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.clientUrl()}/listings/${String(listingId)}?checkout=cancelled`,
    });
    await orderModel.update(order._id, { checkoutSessionId: session.id });
    sendResponse(res, { statusCode: 201, message: "Checkout ready", data: { orderId: String(order._id), url: session.url } });
  } catch {
    await orderModel.transition(order._id, { status: "pending" }, { status: "cancelled", holdUntil: null, cancelReason: "The payment page could not be opened" }, { status: "cancelled", at: new Date(), note: "Stripe could not start the payment" });
    await orderModel.releaseListing(listingId, buyerId);
    throw new AppError(502, "The payment page could not be opened. Please try again in a moment.");
  }
}

function buildFilter(query: OrderListQuery, base: Filter<OrderDoc>) {
  const filter: Filter<OrderDoc> = { ...base };
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    const byId = toObjectId(query.search);
    filter.$or = [{ "listing.title": pattern }, { "buyer.name": pattern }, { "buyer.email": pattern }, { "seller.name": pattern }, { "seller.businessName": pattern }, ...(byId ? [{ _id: byId }] : [])];
  }
  if (query.status) filter.status = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.from || query.to) filter.createdAt = { ...(query.from ? { $gte: query.from } : {}), ...(query.to ? { $lte: new Date(query.to.getTime() + 86_399_999) } : {}) };
  return filter;
}

async function respondWithPage(req: Request, res: Response, base: Filter<OrderDoc>, message: string) {
  await orderModel.expireStale();
  const query = orderListSchema.parse(req.query);
  const { items, total } = await orderModel.findMany(buildFilter(query, base), (query.page - 1) * query.limit, query.limit);
  sendResponse(res, { message, data: { items, meta: pageMeta(query.page, query.limit, total) } });
}

const getMyOrders = (req: Request, res: Response) => respondWithPage(req, res, { buyerId: toObjectId(req.user!.id)! }, "Your orders");
const getMySales = (req: Request, res: Response) => respondWithPage(req, res, { sellerId: toObjectId(req.user!.id)!, paymentStatus: { $ne: "unpaid" } }, "Your sales");
const getAllOrders = (req: Request, res: Response) => respondWithPage(req, res, {}, "All orders");

async function loadOrder(req: Request) {
  const id = toObjectId(req.params.id);
  if (!id) throw new AppError(400, "Invalid order id");
  const order = await orderModel.findById(id);
  const me = req.user!;
  const buyer = order && String(order.buyerId) === me.id;
  const seller = order && String(order.sellerId) === me.id && order.paymentStatus !== "unpaid";
  if (!order || (!buyer && !seller && me.role !== "admin")) throw new AppError(404, "This order could not be found");
  return { order, side: buyer ? ("buyer" as const) : seller ? ("seller" as const) : ("admin" as const) };
}

async function getOrder(req: Request, res: Response) {
  await orderModel.expireStale();
  const { order, side } = await loadOrder(req);
  const [payment, review] = await Promise.all([orderModel.paymentOf(order._id), orderModel.reviewOf(order._id)]);
  sendResponse(res, {
    message: "Order",
    data: { ...order, side, payment: payment ? { ...payment, gatewayResponse: undefined } : null, review, canReview: side === "buyer" && order.status === "delivered" && !review },
  });
}

async function cancelOrder(req: Request, res: Response) {
  const { order, side } = await loadOrder(req);
  if (order.status === "pending" && side === "buyer") {
    const data = await orderModel.transition(order._id, { status: "pending" }, { status: "cancelled", holdUntil: null, cancelReason: "Cancelled by the buyer" }, { status: "cancelled", at: new Date(), note: "You cancelled the checkout" });
    if (!data) throw new AppError(409, "This order has already moved on");
    await expireSession(order.checkoutSessionId);
    await orderModel.releaseListing(order.listingId, order.buyerId);
    sendResponse(res, { message: "Checkout cancelled. The item is free for others again.", data });
    return;
  }
  if (order.status === "confirmed" && side === "seller") {
    const reason = req.body?.reason?.trim();
    if (!reason || reason.length < 10) throw new AppError(400, "Tell the buyer why you are cancelling, in at least 10 characters");
    const data = await refundOrder(order, reason, order.seller.businessName ?? order.seller.name);
    sendResponse(res, { message: "Order cancelled and the buyer refunded", data });
    return;
  }
  throw new AppError(409, order.status === "pending" ? "Only the buyer can cancel an unpaid checkout" : "This order can no longer be cancelled here");
}

async function shipOrder(req: Request, res: Response) {
  const { order, side } = await loadOrder(req);
  if (side !== "seller") throw new AppError(403, "Only the seller can ship this order");
  const note = req.body.note ? `Shipped: ${req.body.note}` : "Shipped by the seller";
  const data = await orderModel.transition(order._id, { status: "confirmed" }, { status: "shipped" }, { status: "shipped", at: new Date(), note });
  if (!data) throw new AppError(409, "Only paid orders that have not shipped can be marked shipped");
  await notificationModel.notify(order.buyerId, "order_shipped", `"${order.listing.title}" is on its way. ${req.body.note ?? ""}`.trim(), orderService.orderLink(order, "buyer"));
  sendResponse(res, { message: "Marked as shipped", data });
}

async function deliverOrder(req: Request, res: Response) {
  const { order, side } = await loadOrder(req);
  if (side === "seller") throw new AppError(403, "The buyer confirms when the item arrives");
  const data = await orderModel.transition(order._id, { status: "shipped" }, { status: "delivered" }, { status: "delivered", at: new Date(), note: side === "buyer" ? "The buyer received the item" : "An admin marked the order delivered" });
  if (!data) throw new AppError(409, "Only shipped orders can be marked delivered");
  await Promise.all([
    notificationModel.notify(order.sellerId, "order_delivered", `"${order.listing.title}" was delivered. The sale is complete.`, orderService.orderLink(order, "seller")),
    notificationModel.notify(order.buyerId, "review_prompt", `How was "${order.listing.title}"? Leave a review for the seller.`, orderService.orderLink(order, "buyer")),
  ]);
  sendResponse(res, { message: "Marked as delivered", data });
}

async function refund(req: Request, res: Response) {
  const { order } = await loadOrder(req);
  const data = await refundOrder(order, req.body.reason, "An admin");
  sendResponse(res, { message: "Refund sent", data });
}

export const orderController = { checkout, getMyOrders, getMySales, getAllOrders, getOrder, cancelOrder, shipOrder, deliverOrder, refund };
