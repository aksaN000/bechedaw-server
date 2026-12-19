import type { Request, Response } from "express";
import type { Filter } from "mongodb";
import type Stripe from "stripe";
import { env } from "../../config/env.js";
import type { PaymentDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/escapeRegex.js";
import { toObjectId } from "../../utils/objectId.js";
import { pageMeta } from "../../utils/paging.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { stripe } from "../../utils/stripe.js";
import { orderModel } from "../order/model.js";
import { confirmPaidSession } from "../order/service.js";
import { paymentModel } from "./model.js";
import { confirmSchema, paymentListSchema } from "./validation.js";

async function confirm(req: Request, res: Response) {
  const parsed = confirmSchema.safeParse(req.query);
  if (!parsed.success) throw new AppError(400, "Invalid checkout session");
  const order = await orderModel.findBySession(parsed.data.session_id);
  if (!order || String(order.buyerId) !== req.user!.id) throw new AppError(404, "This payment could not be found");
  const session = await stripe().checkout.sessions.retrieve(parsed.data.session_id);
  const result = await confirmPaidSession(session);
  sendResponse(res, { message: result.paid ? "Payment confirmed" : "Payment not finished yet", data: result });
}

async function closeExpired(session: Stripe.Checkout.Session) {
  const order = await orderModel.findBySession(session.id);
  if (!order || order.status !== "pending") return;
  const done = await orderModel.transition(order._id, { status: "pending" }, { status: "cancelled", holdUntil: null, cancelReason: "The checkout time ran out before payment" }, { status: "cancelled", at: new Date(), note: "The 30 minute checkout ended without payment" });
  if (done) await orderModel.releaseListing(order.listingId, order.buyerId);
}

async function markFailed(session: Stripe.Checkout.Session) {
  const order = await orderModel.findBySession(session.id);
  if (!order || order.paymentStatus !== "unpaid") return;
  const transactionId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? session.id);
  await paymentModel.record({ orderId: order._id, buyerId: order.buyerId, sellerId: order.sellerId, listingTitle: order.listing.title, transactionId, amount: order.amount, method: session.payment_method_types?.[0] ?? "card", status: "failed", gatewayResponse: { sessionId: session.id, paymentStatus: session.payment_status }, createdAt: new Date() });
  const done = await orderModel.transition(order._id, { paymentStatus: "unpaid" }, { status: "cancelled", paymentStatus: "failed", holdUntil: null, cancelReason: "The payment did not go through" }, { status: "cancelled", at: new Date(), note: "The payment failed" });
  if (done) await orderModel.releaseListing(order.listingId, order.buyerId);
}

async function webhook(req: Request, res: Response) {
  const secret = env.stripeWebhookSecret();
  if (!secret) throw new AppError(503, "The Stripe webhook is not set up on this server");
  const raw = (req as Request & { rawBody?: Buffer }).rawBody;
  const signature = req.headers["stripe-signature"];
  if (!raw || typeof signature !== "string") throw new AppError(400, "Missing Stripe signature");
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    throw new AppError(400, "The Stripe signature did not match");
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") await confirmPaidSession(event.data.object);
  if (event.type === "checkout.session.expired") await closeExpired(event.data.object);
  if (event.type === "checkout.session.async_payment_failed") await markFailed(event.data.object);
  res.json({ received: true });
}

async function respondWithPage(req: Request, res: Response, base: Filter<PaymentDoc>, message: string) {
  const query = paymentListSchema.parse(req.query);
  const filter: Filter<PaymentDoc> = { ...base, ...(query.status ? { status: query.status } : {}) };
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ transactionId: pattern }, { listingTitle: pattern }];
  }
  const { items, total, sums } = await paymentModel.findMany(filter, (query.page - 1) * query.limit, query.limit);
  const amountOf = (status: string) => sums.find((row) => row._id === status)?.amount ?? 0;
  sendResponse(res, { message, data: { items, totals: { paid: amountOf("paid"), refunded: amountOf("refunded") }, meta: pageMeta(query.page, query.limit, total) } });
}

const getMyPayments = (req: Request, res: Response) => respondWithPage(req, res, { buyerId: toObjectId(req.user!.id)! }, "Your payments");
const getSalesPayments = (req: Request, res: Response) => respondWithPage(req, res, { sellerId: toObjectId(req.user!.id)! }, "Payments for your sales");
const getAllPayments = (req: Request, res: Response) => respondWithPage(req, res, {}, "All payments");

export const paymentController = { confirm, webhook, getMyPayments, getSalesPayments, getAllPayments };
