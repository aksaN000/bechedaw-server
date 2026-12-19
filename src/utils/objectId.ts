import { ObjectId } from "mongodb";

export function toObjectId(value: unknown) {
  return typeof value === "string" && ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value) ? new ObjectId(value) : null;
}
