import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { env } from "../config/env.js";
import type { AuthUser, UserDoc } from "../types/index.js";
import { AppError } from "./AppError.js";

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
const keys = () => (jwks ??= createRemoteJWKSet(new URL(`${env.clientUrl()}/api/auth/jwks`)));

export async function userFromToken(token: string | null): Promise<AuthUser> {
  if (!token) throw new AppError(401, "Please log in to continue");
  let subject: string | undefined;
  try {
    const { payload } = await jwtVerify(token, keys(), { issuer: env.clientUrl(), audience: env.clientUrl() });
    subject = payload.sub;
  } catch {
    throw new AppError(401, "Your session has expired. Please log in again.");
  }
  if (!subject || !ObjectId.isValid(subject)) throw new AppError(401, "Please log in to continue");
  const user = await getDB().collection<UserDoc>("users").findOne({ _id: new ObjectId(subject) });
  if (!user) throw new AppError(401, "Please log in to continue");
  if (user.isBanned) throw new AppError(403, "Your account is suspended. Contact us if you think this is a mistake.");
  return { id: String(user._id), name: user.name, email: user.email, role: user.role ?? "user", sellerStatus: user.sellerStatus ?? null, suspended: Boolean(user.sellerSuspended) };
}
