import Stripe from "stripe";
import { env } from "../config/env.js";

let client: Stripe | null = null;
export const stripe = () => (client ??= new Stripe(env.stripeKey()));
