import type { Content, FunctionDeclaration, GenerateContentParameters, GoogleGenAI, Part, Type } from "@google/genai";
import { ObjectId } from "mongodb";
import { env } from "../../config/env.js";
import { CONDITIONS, type ListingDoc } from "../../types/index.js";
import { AppError } from "../../utils/AppError.js";
import { toObjectId } from "../../utils/objectId.js";
import { PLATFORM_GUIDE } from "./knowledge.js";
import { assistantModel, type SearchInput } from "./model.js";
import type { AskInput } from "./validation.js";

const MAX_ROUNDS = 4;
const FALLBACK_MODEL = "gemini-flash-latest";
const T = { ARRAY: "ARRAY", NUMBER: "NUMBER", OBJECT: "OBJECT", STRING: "STRING" } as unknown as Record<"ARRAY" | "NUMBER" | "OBJECT" | "STRING", Type>;

let client: GoogleGenAI | null = null;

async function ai() {
  if (!process.env.GEMINI_API_KEY) throw new AppError(503, "The assistant is not set up yet. Please try again later.");
  if (!client) {
    const { GoogleGenAI: Client } = await import("@google/genai");
    client = new Client({ apiKey: env.geminiKey(), apiVersion: "v1beta", httpOptions: { timeout: 40_000 } });
  }
  return client;
}

const overloaded = (error: unknown) => [500, 503].includes((error as { status?: number }).status ?? 0);
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generate(request: Omit<GenerateContentParameters, "model">) {
  const models = [env.geminiModel(), env.geminiModel(), FALLBACK_MODEL];
  for (let attempt = 0; ; attempt++) {
    try {
      return await (await ai()).models.generateContent({ ...request, model: models[attempt] });
    } catch (error) {
      if (!overloaded(error) || attempt === models.length - 1) throw error;
      await pause(700);
    }
  }
}

function friendly(error: unknown): never {
  if (error instanceof AppError) throw error;
  const status = (error as { status?: number }).status;
  if (status === 429 && /PerDay/.test((error as Error).message ?? "")) throw new AppError(429, "The assistant has reached today's limit. Please try again tomorrow, or use search and filters on the Browse page.");
  if (status === 429) throw new AppError(429, "The assistant is busy right now. Please try again in a minute.");
  console.error("Assistant error:", status ?? "", (error as Error).message?.slice(0, 300));
  throw new AppError(503, "The assistant could not answer just now. Please try again in a moment.");
}

const TOOLS: FunctionDeclaration[] = [
  {
    name: "search_listings",
    description: "Search live Bechedaw listings. Use it every time the user wants to find, compare or price something. Returns at most 6 real listings.",
    parameters: {
      type: T.OBJECT,
      properties: {
        query: { type: T.STRING, description: "Keywords for the item, in English, such as 'iphone 12' or 'study table'" },
        category: { type: T.STRING, description: "A category slug from the list in the instructions" },
        condition: { type: T.STRING, enum: [...CONDITIONS] },
        minPrice: { type: T.NUMBER, description: "Lowest price in taka" },
        maxPrice: { type: T.NUMBER, description: "Highest price in taka" },
        location: { type: T.STRING, description: "City or area, such as Dhaka or Mirpur" },
        sort: { type: T.STRING, enum: ["cheapest", "newest", "popular"] },
      },
    },
  },
  {
    name: "get_listing",
    description: "Read one listing in full by its id, to explain its condition, price or details.",
    parameters: { type: T.OBJECT, properties: { id: { type: T.STRING } }, required: ["id"] },
  },
];

const brief = (row: ListingDoc) => ({
  id: String(row._id),
  title: row.title,
  price: row.price,
  previousPrice: row.previousPrice ?? null,
  condition: row.condition,
  location: row.location,
  category: row.category.name,
  seller: row.seller.businessName ?? row.seller.name,
  sold: row.status === "sold",
  summary: row.description.slice(0, 220),
});

async function runTool(name: string, args: Record<string, unknown>, seen: Set<string>, prices: Set<number>) {
  if (name === "search_listings") {
    const input: SearchInput = {
      query: typeof args.query === "string" ? args.query.slice(0, 80) : undefined,
      category: typeof args.category === "string" ? args.category.slice(0, 40) : undefined,
      condition: CONDITIONS.includes(args.condition as never) ? (args.condition as SearchInput["condition"]) : undefined,
      minPrice: typeof args.minPrice === "number" && args.minPrice >= 0 ? args.minPrice : undefined,
      maxPrice: typeof args.maxPrice === "number" && args.maxPrice > 0 ? args.maxPrice : undefined,
      location: typeof args.location === "string" ? args.location.slice(0, 40) : undefined,
      sort: ["cheapest", "newest", "popular"].includes(args.sort as string) ? (args.sort as SearchInput["sort"]) : undefined,
    };
    const rows = await assistantModel.search(input);
    rows.forEach((row) => {
      seen.add(String(row._id));
      prices.add(row.price);
      if (row.previousPrice) prices.add(row.previousPrice);
    });
    return { count: rows.length, listings: rows.map(brief) };
  }
  if (name === "get_listing") {
    const id = toObjectId(args.id);
    const row = id ? await assistantModel.findOne(id) : null;
    if (!row) return { error: "No listing with that id" };
    seen.add(String(row._id));
    prices.add(row.price);
    return { ...brief(row), description: row.description.slice(0, 900) };
  }
  return { error: "Unknown tool" };
}

function systemPrompt(categories: { name: string; slug: string; live: number }[], context: string | null) {
  return `You are Bechedaw Assistant, the shopping helper on Bechedaw, a marketplace for pre-owned goods in Bangladesh.

How to answer:
- Be warm, short and practical. Plain sentences, at most about 90 words, no markdown headings or tables.
- For anything about finding, comparing or pricing items, call search_listings first. Only mention listings the tools returned. Never invent a listing, price, seller, stock or delivery time.
- If nothing matches, say so and suggest a wider search, a nearby category or saving a search later. Do not make up alternatives.
- To show a listing as a card, write [[item:ID]] on its own line, using the id from the tool. Show at most 4.
- For a fair price, look at prices of similar live listings from search_listings and say what range they sit in. If there are none, say you cannot judge it from the site.
- Answer questions about buying, selling, payments, reviews and conditions from the guide below. If the guide does not cover it, say so and point to the Contact page.
- Never ask for or repeat card numbers, passwords or ID numbers. You cannot place orders, change accounts or contact sellers.
- End with one line [[next:suggestion one|suggestion two|suggestion three]] giving short follow-up questions the user could tap.

Categories (slug: name, live listings):
${categories.map((category) => `${category.slug}: ${category.name} (${category.live})`).join("\n")}
${context ? `\nThe user is looking at this listing right now: ${context}\n` : ""}
${PLATFORM_GUIDE}`;
}

const AMOUNT = /(?:৳|tk\.?|taka|bdt)\s?(\d[\d,]*)|(\d[\d,]*)\s?(?:৳|tk\b|taka|bdt)/gi;
const DEFAULT_NEXT = ["Find a phone under 20,000 taka", "How does checkout work?", "How do I start selling?"];

export type AssistantCard = { id: string; title: string; price: number; previousPrice: number | null; condition: string; location: string; image: string | null; seller: string };

export async function ask({ messages, listingId }: AskInput) {
  const categories = await assistantModel.categories();
  const seen = new Set<string>();
  const prices = new Set<number>();
  let context: string | null = null;
  const contextId = toObjectId(listingId);
  if (contextId) {
    const row = await assistantModel.findOne(contextId);
    if (row) {
      context = `"${row.title}" (id ${String(row._id)}), ${row.price} taka, ${row.condition}, in ${row.location}${row.status === "sold" ? ", already sold" : ""}.`;
      seen.add(String(row._id));
      prices.add(row.price);
    }
  }

  const contents: Content[] = messages.map((message) => ({ role: message.role, parts: [{ text: message.text }] }));
  let text = "";
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const response = await generate({
        contents,
        config: { systemInstruction: systemPrompt(categories, context), tools: [{ functionDeclarations: TOOLS }], temperature: 0.5, maxOutputTokens: 700 },
      });
      const calls = response.functionCalls ?? [];
      if (!calls.length || round === MAX_ROUNDS - 1) {
        text = response.text ?? "";
        break;
      }
      contents.push({ role: "model", parts: response.candidates?.[0]?.content?.parts ?? calls.map((call) => ({ functionCall: call }) as Part) });
      const results: Part[] = [];
      for (const call of calls) results.push({ functionResponse: { id: call.id, name: call.name, response: await runTool(call.name ?? "", (call.args ?? {}) as Record<string, unknown>, seen, prices) } });
      contents.push({ role: "user", parts: results });
    }
  } catch (error) {
    friendly(error);
  }

  const ids = [...new Set([...text.matchAll(/\[\[item:([a-f\d]{24})\]\]/gi)].map((match) => match[1]))].filter((id) => seen.has(id)).slice(0, 4);
  const rows = ids.length ? await assistantModel.findLive(ids.map((id) => new ObjectId(id))) : [];
  const cards: AssistantCard[] = ids
    .map((id) => rows.find((row) => String(row._id) === id))
    .filter((row): row is ListingDoc => Boolean(row))
    .map((row) => ({ id: String(row._id), title: row.title, price: row.price, previousPrice: row.previousPrice ?? null, condition: row.condition, location: row.location, image: row.images[0] ?? null, seller: row.seller.businessName ?? row.seller.name }));

  const next = (text.match(/\[\[next:([^\]]*)\]\]/i)?.[1] ?? "")
    .split("|")
    .map((item) => item.trim())
    .filter((item) => item.length > 2 && item.length < 80)
    .slice(0, 3);

  const known = new Set<number>(prices);
  const asked = messages.map((message) => message.text).join(" ");
  for (const match of asked.matchAll(/\d[\d,]*/g)) known.add(Number(match[0].replace(/,/g, "")));
  const reply = text
    .replace(/\[\[item:[^\]]*\]\]/gi, "")
    .replace(/\[\[next:[^\]]*\]\]/gi, "")
    .replace(AMOUNT, (whole, a, b) => (known.has(Number(String(a ?? b).replace(/,/g, ""))) ? whole : "the listed price"))
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    reply: reply || (cards.length ? "Here are a few that fit." : "I could not find an answer to that. Could you tell me a little more about what you need?"),
    cards,
    next: next.length ? next : DEFAULT_NEXT,
  };
}
