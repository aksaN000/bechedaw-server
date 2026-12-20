import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listingSchema, listQuerySchema, reviewListingSchema } from "../src/module/listing/validation.js";
import { escapeRegex } from "../src/utils/escapeRegex.js";
import { toObjectId } from "../src/utils/objectId.js";
import { pageMeta } from "../src/utils/paging.js";
import { slugify } from "../src/utils/slugify.js";

const listing = () => ({
  title: "Wooden study table",
  description: "Solid wood, a few small scratches on the top, no wobble.",
  images: ["https://i.ibb.co/abc/table.jpg"],
  price: 3500,
  categoryId: "6b26f7db85bf37c6bf0b4e39",
  condition: "used",
  location: "Mirpur, Dhaka",
});

describe("helpers", () => {
  it("count pages, with at least one page", () => {
    assert.deepEqual(pageMeta(2, 12, 30), { page: 2, limit: 12, total: 30, totalPages: 3 });
    assert.equal(pageMeta(1, 12, 0).totalPages, 1);
  });

  it("turn names into url slugs", () => {
    assert.equal(slugify("Home & Kitchen"), "home-and-kitchen");
    assert.equal(slugify("  Kids' Toys!! "), "kids-toys");
  });

  it("escape search text so symbols are matched literally", () => {
    assert.ok(new RegExp(escapeRegex("iPhone (64GB) + case")).test("iPhone (64GB) + case, boxed"));
  });

  it("only accept real 24 character ids", () => {
    assert.equal(toObjectId("6b26f7db85bf37c6bf0b4e39")?.toString(), "6b26f7db85bf37c6bf0b4e39");
    assert.equal(toObjectId("123456789012"), null);
    assert.equal(toObjectId(42), null);
  });
});

describe("listings", () => {
  it("accept a complete listing", () => {
    assert.ok(listingSchema.safeParse(listing()).success);
  });

  it("need a price of at least 100 taka in whole taka", () => {
    assert.ok(!listingSchema.safeParse({ ...listing(), price: 50 }).success);
    assert.ok(!listingSchema.safeParse({ ...listing(), price: 350.5 }).success);
  });

  it("need between one and six photos", () => {
    assert.ok(!listingSchema.safeParse({ ...listing(), images: [] }).success);
    assert.ok(!listingSchema.safeParse({ ...listing(), images: Array(7).fill("https://i.ibb.co/a.jpg") }).success);
  });

  it("need a reason of at least 10 characters to reject", () => {
    assert.ok(reviewListingSchema.safeParse({ decision: "approve" }).success);
    assert.ok(!reviewListingSchema.safeParse({ decision: "reject", reason: "blurry" }).success);
    assert.ok(reviewListingSchema.safeParse({ decision: "reject", reason: "The photos are too blurry to judge" }).success);
  });
});

describe("browse filters", () => {
  it("fall back to safe defaults instead of failing", () => {
    const query = listQuerySchema.parse({ sort: "cheapest", page: "-3", limit: "500", condition: "broken", minPrice: "abc" });
    assert.equal(query.sort, "newest");
    assert.equal(query.page, 1);
    assert.equal(query.limit, 12);
    assert.equal(query.condition, undefined);
    assert.equal(query.minPrice, undefined);
  });

  it("keep valid filters", () => {
    const query = listQuerySchema.parse({ sort: "price-asc", page: "2", limit: "24", condition: "like-new", minPrice: "1000" });
    assert.deepEqual([query.sort, query.page, query.limit, query.condition, query.minPrice], ["price-asc", 2, 24, "like-new", 1000]);
  });
});
