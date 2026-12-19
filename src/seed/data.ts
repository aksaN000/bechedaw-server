import type { Condition } from "../types/index.js";

export const DEMO_EMAILS = {
  buyer: "buyer@bechedaw.demo",
  seller: "seller@bechedaw.demo",
  pending: "pending@bechedaw.demo",
};

export const CATEGORIES = [
  { slug: "electronics", name: "Electronics", description: "Phones, laptops, cameras, headphones and consoles, checked and ready to use." },
  { slug: "furniture", name: "Furniture", description: "Chairs, tables, shelves, sofas and wardrobes for a home or a first flat." },
  { slug: "vehicles", name: "Vehicles", description: "Bicycles, motorcycles, scooters and parts from owners across the country." },
  { slug: "books", name: "Books", description: "Textbooks, novels, comics and admission guides at a fraction of the shop price." },
  { slug: "fashion", name: "Fashion", description: "Bags, shoes, watches, jackets, sarees and shawls with plenty of life left." },
  { slug: "home-appliances", name: "Home Appliances", description: "Fans, rice cookers, blenders, irons, ovens and fridges for everyday use." },
  { slug: "sports", name: "Sports & Fitness", description: "Cricket bats, footballs, rackets and weights for the field or the gym." },
  { slug: "music", name: "Musical Instruments", description: "Guitars, harmoniums, keyboards and violins looking for a new player." },
  { slug: "kids", name: "Kids & Toys", description: "Toys, prams and kids' bikes that children grew out of, not wore out." },
];

export const PRICE_RANGE: Record<string, [number, number]> = {
  electronics: [3500, 85000],
  furniture: [1500, 38000],
  vehicles: [4500, 165000],
  books: [150, 2400],
  fashion: [600, 12000],
  "home-appliances": [1200, 32000],
  sports: [500, 9000],
  music: [2500, 45000],
  kids: [400, 7500],
};

export const LOCATIONS = ["Dhanmondi, Dhaka", "Mirpur, Dhaka", "Uttara, Dhaka", "Gulshan, Dhaka", "Mohammadpur, Dhaka", "Bashundhara, Dhaka", "Agrabad, Chattogram", "Nasirabad, Chattogram", "Zindabazar, Sylhet", "Shaheb Bazar, Rajshahi", "Sonadanga, Khulna", "Kandirpar, Cumilla", "Mymensingh Sadar, Mymensingh", "Rangpur Sadar, Rangpur"];

export const SELLERS = [
  { name: "Tanvir Hasan", businessName: "Tanvir's Gadget Corner", businessDescription: "Second-hand phones and laptops, each one tested before it is listed." },
  { name: "Farzana Akter", businessName: "Ghor Shajano", businessDescription: "Pre-owned furniture and home pieces from families moving house." },
  { name: "Rakibul Islam", businessName: "Two Wheels Mirpur", businessDescription: "Bicycles and motorcycles, serviced and with papers checked." },
  { name: "Sharmin Sultana", businessName: "Boighor Exchange", businessDescription: "Used books for students and readers, sorted by subject." },
  { name: "Imran Chowdhury", businessName: "Chattala Closet", businessDescription: "Bags, shoes and watches in good shape, priced fairly." },
  { name: "Nasima Khatun", businessName: "Shongshar Appliances", businessDescription: "Kitchen and home appliances that still have years of use left." },
  { name: "Mehedi Hasan", businessName: "Sixer Sports", businessDescription: "Cricket, football and gym gear from players who upgraded." },
  { name: "Ayesha Siddiqua", businessName: "Shur Music House", businessDescription: "Instruments for learners and players, tuned before sale." },
];

export const BUYERS = ["Sabbir Ahmed", "Mitu Rahman", "Arif Hossain", "Jannatul Ferdous", "Shakil Mahmud", "Rumana Begum", "Fahim Khan", "Tahsin Ahmed", "Lamia Islam", "Kamrul Hasan"];

export const PENDING_SELLERS = [
  { name: "Zahid Kabir", businessName: "Kabir Reuse Store", businessDescription: "Collecting good used electronics from offices that are upgrading.", nid: "NID 1990 2694 5512" },
  { name: "Moushumi Das", businessName: "Purono Shaj", businessDescription: "Handpicked pre-owned sarees and shawls from Tangail and Rajshahi.", nid: "NID 1987 4410 7728" },
];

export const REJECTED_SELLER = { name: "Shamim Reza", businessName: "Quick Deals 24", businessDescription: "Everything cheap, message for price.", nid: "", reason: "The business description does not say what you sell, and no ID document was attached." };

export const OPENERS: Record<Condition, string[]> = {
  new: ["Never used, still in its original packing.", "Bought as a gift and never opened.", "Brand new, I bought two by mistake."],
  "like-new": ["Used only a handful of times and kept with care.", "Looks and works like new, no marks at all.", "Barely used, everything works perfectly."],
  used: ["Used for a while but works exactly as it should.", "Normal signs of use, nothing broken.", "Has a few small marks, shown in the photos, works well."],
  refurbished: ["Serviced and repaired recently, works like new.", "Restored with new parts where needed.", "Fully checked and fixed by a technician last month."],
};

export const CLOSERS = [
  "Selling because I am moving to a smaller flat.",
  "Selling because I upgraded.",
  "Selling as it is not used much any more.",
  "Price is fair for the condition. Pickup or delivery through Bechedaw.",
  "Happy to answer questions about it.",
  "Selling to make space at home.",
];

export const NOTES: Record<string, string[]> = {
  electronics: ["Battery holds a full day of normal use.", "Comes with the charger.", "Screen has no scratches or dead pixels.", "All ports and buttons work."],
  furniture: ["Solid and steady, no wobble.", "Wood is in good shape with no termite damage.", "Easy to take apart for moving."],
  vehicles: ["Brakes and chain were serviced recently.", "Tyres have plenty of tread left.", "Papers are up to date."],
  books: ["No highlighting or torn pages.", "Clean copy with a few notes in pencil.", "Spine is intact and pages are clean."],
  fashion: ["No stains or tears.", "Original stitching, nothing altered.", "Stored in a cover, smells fresh."],
  "home-appliances": ["Runs quietly and heats up properly.", "All settings work.", "Cleaned and ready to use."],
  sports: ["Good grip and balance.", "Used for one season only.", "No cracks or splits."],
  music: ["Stays in tune well.", "Strings were changed recently.", "Sound is clear with no buzzing."],
  kids: ["Washed and cleaned.", "No sharp edges or loose parts.", "My child grew out of it quickly."],
};

export const REVIEW_TEXT: Record<number, string[]> = {
  5: ["Exactly as described and the seller packed it carefully. Would buy again.", "Great condition and quick delivery. Very honest seller.", "Item was even better than the photos. Smooth payment and fast shipping.", "Friendly seller, answered all my questions and shipped the next day."],
  4: ["Good item for the price. Delivery took a couple of days longer than expected.", "Works well, a small mark that was not in the photos but nothing serious.", "Happy with it overall. Packing could be a little better."],
  3: ["Item is fine but it took a while to ship.", "Works, but the condition is closer to used than like new."],
  2: ["Took over a week to ship and the box was damaged."],
};
