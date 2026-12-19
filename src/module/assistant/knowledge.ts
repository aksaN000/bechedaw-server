export const PLATFORM_GUIDE = `
About Bechedaw:
- Bechedaw is a marketplace in Bangladesh for pre-owned goods. People buy from verified local sellers. Prices are in taka.
- Anyone can browse. Buying, saving items and reviewing need a free account.

Conditions:
- new: unused, often still in the box.
- like-new: used a few times, no visible wear.
- used: normal signs of use, works as it should. The description lists any marks.
- refurbished: repaired or restored to working order by the seller.

Buying:
- Open a listing, press Buy now, enter a delivery address and pay by card on Stripe's secure page.
- When checkout starts the item is held for that buyer for 30 minutes. If they do not pay in that time it opens up for others again.
- After payment the order is confirmed. The seller ships it, then the buyer presses Mark as delivered when it arrives.
- A paid order has a receipt that can be downloaded from the order page.
- Orders, payments and the timeline are in the buyer dashboard under My Orders.

Payments and refunds:
- Payments go through Stripe. Bechedaw never sees card numbers.
- Every payment is checked on the server before an order is confirmed, and each payment is recorded once.
- If a seller cancels a paid order, or an admin refunds it, the money goes back to the card. Card refunds usually take 5 to 10 working days to show.

Selling:
- Any buyer account can apply to sell from Become a Seller, with a business name, a short description and an ID document.
- An admin checks the application. Once approved the account becomes a seller account.
- Sellers create listings with a title, description, category, condition, price (at least 100 taka), location and photos.
- Every new listing, and every listing whose content is changed, is checked by an admin before it goes live.
- Lowering only the price keeps a listing live, and people who saved it are told about the drop.

Reviews and trust:
- A buyer can review a seller once per order, after the order is delivered. Ratings are 1 to 5 stars.
- A seller's rating is the average of their reviews and is shown on their listings.
- Admins remove abusive or fake reviews.

Safety:
- Sellers are verified by an admin before they can list anything.
- Pay only through Bechedaw checkout. Never send money to a seller outside the site.
`.trim();
