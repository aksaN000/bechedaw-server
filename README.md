# Bechedaw.com API

[![CI](https://github.com/aksaN000/bechedaw-server/actions/workflows/ci.yml/badge.svg)](https://github.com/aksaN000/bechedaw-server/actions/workflows/ci.yml)

REST API for [Bechedaw.com](https://github.com/aksaN000/bechedaw-client), a community marketplace for pre-owned goods in Bangladesh. It handles listings with server-side search, seller verification, checkout with Stripe, orders, reviews, notifications, role-based analytics and the Bechedaw Assistant.

**Live site:** https://bechedaw-bd.vercel.app

**Live API:** https://bechedaw-bd-api.vercel.app

## Architecture

```mermaid
flowchart LR
  user([Browser]) --> site["Next.js site<br/>Vercel, Mumbai"]
  site -- "Better Auth sessions<br/>and Google sign-in" --> db[("MongoDB Atlas")]
  site -- "REST with a short-lived JWT" --> api["Express API<br/>Vercel, Mumbai"]
  api -- "verifies the JWT with<br/>the site's public keys" --> site
  api --> db
  api -- "Checkout and refunds" --> stripe["Stripe"]
  stripe -- "webhook confirms payment" --> api
  api -- "assistant with<br/>listing search tools" --> gemini["Google Gemini"]
  api -- "photo uploads" --> imgbb["imgbb"]
```

The site signs people in with Better Auth and hands the browser a short-lived JWT. The API checks that token against the site's public keys, so the two apps never share a secret. A payment only counts once the Stripe webhook (or a server-side check of the session) confirms it, and the assistant can only name listings its search tool actually returned.

## Tech stack

- Express 5 with TypeScript
- MongoDB native driver with aggregation pipelines
- jose for verifying JWTs issued by Better Auth on the client
- Stripe Checkout, webhooks and refunds
- Google Gemini (`@google/genai`) with tool calling for the assistant
- zod for request validation
- imgbb for image hosting, called from the server so the key stays private

## Project layout

```
server.ts                  starts the app locally, exports it for Vercel
src/app.ts                 middleware and routes
src/config/env.ts          environment variables
src/config/db.ts           MongoDB connection and indexes
src/middleware/            token check, role checks, validation, errors, rate limit
src/module/<name>/         model, controller, route and validation for each feature
src/seed/                  sample data and photo list
```

Modules: `analytics`, `assistant`, `category`, `listing`, `notification`, `order`, `payment`, `review`, `sellerApplication`, `upload`, `user`.

## Authentication and roles

Users log in on the Next.js client with Better Auth. The client asks Better Auth for a short-lived JWT and sends it as `Authorization: Bearer <token>`. The API verifies it against the client's public keys at `/api/auth/jwks` (issuer and audience must be the client URL), then loads the user from the `users` collection. A role change by an admin takes effect on the next request, and banned accounts are refused with 403.

| Middleware | Allows |
|---|---|
| `verifyToken` | Any logged-in account that is not banned |
| `verifyUser` | Buyers and sellers (admins cannot buy) |
| `verifySeller` | Sellers with `sellerStatus: approved`. Pending and rejected sellers get 403 |
| `verifyShopOpen` | Approved sellers whose shop is not suspended (create and edit listings) |
| `verifyAdmin` | Admins |

Ownership is checked inside each handler too: a seller can only edit their own listings, and an order is visible only to its buyer, its seller (once paid) and admins. Anything else returns 404, so IDs cannot be probed.

## How checkout and payment work

1. `POST /orders/checkout` takes a listing ID and a shipping address. Nothing about the price comes from the client: the amount is read from the listing in the database.
2. The listing is held for the buyer for 30 minutes with one atomic update (`heldBy`, `holdUntil`). If another buyer already holds it, the request is refused, so two people can never pay for the same item. Starting checkout again cancels the buyer's earlier unpaid order.
3. A Stripe Checkout session in BDT is created with the same 30 minute expiry, and the order is stored as `pending` / `unpaid`.
4. After payment, the success page calls `GET /payments/confirm`, and Stripe calls `POST /payments/webhook`. Both retrieve the session from Stripe and run the same confirmation:
   - the payment is inserted with a unique index on `transactionId` (the Stripe payment intent), so it is recorded once no matter how many times it is confirmed;
   - the order moves to `confirmed` / `paid` only if it is still unpaid;
   - the listing is marked `sold`. If it was sold to someone else in the meantime, the payment is refunded automatically.
5. Expired or failed sessions cancel the order and release the hold.

After that the seller marks the order shipped (with an optional courier note), the buyer or seller marks it delivered, and the buyer can leave one review. A seller can cancel a paid order with a reason, and an admin can refund confirmed or shipped orders. Both go through the Stripe refunds API, set the payment to `refunded` and put the listing back on sale.

Statuses follow the brief: orders `pending | confirmed | shipped | delivered | cancelled | refunded`, order payment `unpaid | paid | failed | refunded`, payment records `pending | paid | failed | refunded`.

## Listings and moderation

- New listings start as `pending` and go live when an admin approves them. Rejected listings carry the admin's reason.
- Changing the photos, title, description, category or condition of a live listing sends it back to review. Lowering only the price keeps it live, stores the previous price, and notifies everyone who saved it.
- Sold listings cannot be edited, and listings cannot be edited or deleted while a buyer is paying for them.
- Deleting a listing never touches orders: each order keeps a snapshot of the listing, buyer and seller.
- Banning a user or suspending a shop hides all of that seller's listings at once (`sellerBanned`), and they come back when the ban is lifted.

## Endpoints

Every route the site uses, with who can call it.

<details>
<summary>Show all 43 endpoints</summary>

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/listings` | public | Live listings with `search` (title and description), `category`, `condition`, `location`, `minPrice`, `maxPrice`, `featured`, `seller`, `sort` (`newest`, `price-asc`, `price-desc`, `popular`), `page`, `limit` |
| GET | `/listings/stats` | public | Live listings and verified sellers for the home page |
| GET | `/listings/mine` | seller | The seller's listings, with the same filters plus `status` |
| GET | `/listings/admin/all` | admin | All listings with filters and `status` |
| GET | `/listings/:id` | public | Listing details, seller rating and related listings. Owners and admins also see pending ones |
| POST | `/listings` | seller | Create a listing (pending) |
| PATCH | `/listings/:id` | seller (owner) | Edit a listing |
| DELETE | `/listings/:id` | owner, admin | Delete a listing. Admins can give a reason that is sent to the seller |
| PATCH | `/listings/:id/review` | admin | Approve or reject with a reason |
| PATCH | `/listings/:id/feature` | admin | Feature or unfeature a live listing |
| GET | `/categories` | public | Categories with live listing counts. Admins get hidden ones too with `all=true` |
| GET | `/categories/:slug` | public | One category |
| POST, PATCH, DELETE | `/categories`, `/categories/:id` | admin | Create, edit, hide and delete. Deleting a category with listings is refused |
| POST | `/orders/checkout` | buyer | Hold the item and create a Stripe Checkout session |
| GET | `/orders/mine` | logged in | Orders placed by this account |
| GET | `/orders/sales` | seller | Paid orders for the seller's listings |
| GET | `/orders/admin/all` | admin | All orders with `search` (order ID, item, buyer, seller), `status`, `paymentStatus`, `from`, `to` |
| GET | `/orders/:id` | buyer, seller, admin | Order details with payment and review |
| PATCH | `/orders/:id/cancel` | buyer, seller | Buyer cancels an unpaid checkout; seller cancels a paid order with a refund |
| PATCH | `/orders/:id/ship` | seller | Mark shipped |
| PATCH | `/orders/:id/deliver` | buyer, seller, admin | Mark delivered |
| PATCH | `/orders/:id/refund` | admin | Refund with a reason |
| GET | `/payments/confirm` | buyer | Verify a Checkout session with Stripe and confirm the order |
| POST | `/payments/webhook` | Stripe | Signed webhook for completed, failed and expired sessions |
| GET | `/payments/mine`, `/payments/sales`, `/payments/admin/all` | buyer, seller, admin | Payment history with totals, search and status filter |
| POST | `/reviews` | buyer | Review a delivered order, once |
| GET | `/reviews/recent` | public | Recent good reviews for the home page |
| GET | `/reviews/seller/:id`, `/reviews/seller/:id/score` | public | A seller's reviews and rating breakdown |
| GET | `/reviews/mine`, `/reviews/received`, `/reviews/admin/all` | buyer, seller, admin | Reviews written, received, or all |
| PATCH | `/reviews/:id/remove` | admin | Remove a review with a reason |
| POST | `/seller-applications` | logged in | Apply to sell with a shop name, description and ID document |
| GET | `/seller-applications/mine` | logged in | The latest application and its status |
| GET | `/seller-applications` | admin | Applications filtered by status |
| PATCH | `/seller-applications/:id/review` | admin | Approve, or reject with a reason |
| GET, PATCH | `/users/me` | logged in | Own profile (name, photo, phone, address, and shop details for sellers) |
| GET, POST, DELETE | `/users/me/wishlist`, `/users/me/wishlist/ids`, `/users/me/wishlist/:listingId` | logged in | Wishlist |
| GET | `/users/sellers/:id` | public | A seller's public shop profile |
| GET | `/users`, `/users/:id` | admin | Search accounts by name or email; details with orders bought and sold |
| PATCH | `/users/:id/ban`, `/users/:id/suspend`, `/users/:id/promote` | admin | Ban, suspend a shop, or make a buyer a seller |
| GET | `/analytics/user`, `/analytics/seller`, `/analytics/admin` | buyer, seller, admin | Dashboard statistics |
| GET, PATCH | `/notifications`, `/notifications/read` | logged in | Notifications and mark all read |
| POST | `/assistant` | public, rate limited | Ask the Bechedaw Assistant |
| POST | `/uploads/image` | public, rate limited | Upload an image to imgbb and get its URL |

</details>

Every response has the shape `{ success, message, data }`. Validation errors also include `errors: [{ field, message }]`.

## Analytics

All dashboard numbers come from aggregation pipelines in `src/module/analytics/model.ts`, using `$match`, `$group`, `$project`, `$lookup` and `$sort`, with months grouped in Bangladesh time:

- **Buyer:** orders placed, total spent (refunds excluded), wishlist size, order statuses, monthly spending, recent orders and reviews.
- **Seller:** listings by status, orders received, revenue, orders waiting to ship, monthly revenue and orders, rating, most viewed listings.
- **Admin:** buyers, sellers (approved and pending), banned accounts, listings by status, orders, revenue, monthly listing, order and revenue trends, application counts and monthly approval trend, most popular categories (`$lookup` into listings) and revenue per seller (`$lookup` into users and listings).

## Bechedaw Assistant

`POST /assistant` sends the conversation to Gemini with two tools: `search_listings` (keywords, category, condition, price range, location, sort) and `get_listing`. The tools only return live listings and only safe fields (title, price, condition, location, category, seller name, a short description). The model is told to recommend only what the tools returned, and the server enforces it:

- listing cards are built from the database, and only for IDs the tools actually returned;
- any taka amount in the reply that did not come from a listing or from the user's own message is replaced with "the listed price";
- the platform FAQ (buying, selling, payments, refunds, reviews, conditions) is part of the instructions, so answers match how the site really works.

The API key stays on the server, and the endpoint is rate limited to 20 questions per 10 minutes.

## Tests

`npm test` runs the unit tests in `tests/` with Node's built-in test runner: paging, slugs, search escaping, id checks, the listing rules (price floor, one to six photos, a reason to reject) and the browse filters falling back to safe defaults. CI runs them, along with the typecheck, on every push.

## Running locally

```bash
npm install
cp .env.example .env      # fill in the values below
npm run dev               # http://localhost:5100
```

| Variable | Purpose |
|---|---|
| `MONGODB_URI`, `DB_NAME` | MongoDB Atlas connection and database name (`bechedaw`) |
| `CLIENT_URL` | The Next.js site. Used for CORS and to fetch the JWKS |
| `STRIPE_SECRET_KEY` | Stripe secret key (test mode) |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the webhook pointing at `/payments/webhook` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Google AI Studio key and model (default `gemini-flash-lite-latest`) |
| `IMGBB_API_KEY` | imgbb key for uploads |

### Sample data

1. In the client, run `npm run demo-users` to create the admin and the demo buyer, seller and pending seller accounts.
2. Here, run `npm run seed`. It removes earlier sample data (everything marked `seed: true`) and adds 9 categories, 77 listings with real photos, sample sellers and buyers, orders, payments, reviews and seller applications, and links some of them to the demo accounts. Real accounts and orders are never touched.

The listing photos are freely licensed images from Wikimedia Commons, rehosted on imgbb. Authors and licences are listed in `src/seed/photos.json` and on the site's Photo credits page.

## License

[MIT](LICENSE)
