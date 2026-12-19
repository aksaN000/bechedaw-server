import type Stripe from "stripe";
import type { OrderDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { stripe } from "../../utils/stripe.js";
import { notificationModel } from "../notification/model.js";
import { paymentModel } from "../payment/model.js";
import { orderModel } from "./model.js";

const orderLink = (order: OrderDoc, side: "buyer" | "seller") => (side === "buyer" ? `/dashboard/user/orders/${String(order._id)}` : `/dashboard/seller/orders/${String(order._id)}`);

export async function expireSession(sessionId?: string | null) {
  if (!sessionId || sessionId.startsWith("seed_")) return;
  try {
    await stripe().checkout.sessions.expire(sessionId);
  } catch {
    return;
  }
}

async function sendRefund(transactionId: string, seed?: boolean) {
  if (seed || !transactionId.startsWith("pi_")) return null;
  const refund = await stripe().refunds.create({ payment_intent: transactionId });
  return refund.id;
}

export async function refundOrder(order: OrderDoc, reason: string, byName: string, relist = true) {
  if (order.paymentStatus !== "paid") throw new AppError(409, "Only paid orders can be refunded");
  const payment = await paymentModel.findForOrder(order._id);
  if (!payment) throw new AppError(409, "No payment was found for this order");
  const now = new Date();
  const locked = await orderModel.transition(
    order._id,
    { status: { $in: ["confirmed", "shipped"] }, paymentStatus: "paid" },
    { status: "refunded", paymentStatus: "refunded", cancelReason: reason },
    { status: "refunded", at: now, note: `${byName} refunded the payment: ${reason}` },
  );
  if (!locked) throw new AppError(409, "This order can no longer be refunded");
  let refundId: string | null;
  try {
    refundId = await sendRefund(payment.transactionId, order.seed || payment.seed);
  } catch {
    await orderModel.update(order._id, { status: order.status, paymentStatus: "paid", cancelReason: null, timeline: order.timeline });
    throw new AppError(502, "Stripe did not accept the refund. Nothing was changed, so you can try again.");
  }
  await paymentModel.markRefunded(payment._id, refundId);
  if (relist) await orderModel.relistListing(order.listingId);
  const sellerNote = relist ? `The order for "${order.listing.title}" was refunded and the listing is live again.` : `A late payment for "${order.listing.title}" was refunded.`;
  await Promise.all([
    notificationModel.notify(order.buyerId, "order_refunded", `Your payment of ${order.amount} taka for "${order.listing.title}" was refunded. ${reason}`, orderLink(order, "buyer")),
    notificationModel.notify(order.sellerId, "order_refunded", `${sellerNote} ${reason}`, orderLink(order, "seller")),
  ]);
  return locked;
}

export async function confirmPaidSession(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return { order: session.id ? await orderModel.findBySession(session.id) : null, paid: false };
  const order = await orderModel.findBySession(session.id);
  if (!order) throw new AppError(404, "No order matches this payment");
  if (order.paymentStatus !== "unpaid") return { order, paid: true };
  const transactionId = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? session.id);
  const payment = await paymentModel.record({
    orderId: order._id,
    buyerId: order.buyerId,
    sellerId: order.sellerId,
    listingTitle: order.listing.title,
    transactionId,
    amount: (session.amount_total ?? order.amount * 100) / 100,
    method: session.payment_method_types?.[0] ?? "card",
    status: "paid",
    gatewayResponse: { sessionId: session.id, paymentStatus: session.payment_status, currency: session.currency, customerEmail: session.customer_details?.email ?? null },
    createdAt: new Date(),
  });
  if (!payment) return { order: await orderModel.findById(order._id), paid: true };
  const now = new Date();
  const confirmed = await orderModel.transition(
    order._id,
    { paymentStatus: "unpaid" },
    { status: "confirmed", paymentStatus: "paid", holdUntil: null, cancelReason: null },
    { status: "confirmed", at: now, note: `Paid ${payment.amount} taka by ${payment.method}` },
  );
  if (!confirmed) return { order: await orderModel.findById(order._id), paid: true };
  const sold = await orderModel.markListingSold(order.listingId);
  if (!sold) {
    const refunded = await refundOrder(confirmed, "The item was sold to someone else before this payment finished", "Bechedaw", false);
    return { order: refunded, paid: true };
  }
  await Promise.all([
    notificationModel.notify(order.buyerId, "order_paid", `Payment received for "${order.listing.title}". The seller will ship it soon.`, orderLink(order, "buyer")),
    notificationModel.notify(order.sellerId, "order_new", `"${order.listing.title}" was sold for ${order.amount} taka. Ship it to ${order.shippingAddress.city}.`, orderLink(order, "seller")),
  ]);
  return { order: confirmed, paid: true };
}

export const orderService = { orderLink };
