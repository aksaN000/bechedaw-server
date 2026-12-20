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
  fashion: ["No damage beyond what the photos show.", "Kept clean and stored carefully.", "From a smoke-free home."],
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

export const ITEM_FACTS: Record<string, [number, Condition]> = {
  "Big lot of second-hand books, clearing my shelf": [1800, "used"],
  "Bangla storybooks and children's books, lot of 30": [1500, "used"],
  "Assorted textbooks and reference books": [900, "used"],
  "Vintage hardcover books, set of 4": [1200, "used"],
  "Antique leather-bound books, 3 volumes": [4500, "used"],
  "Old hardcover classics, collector's lot": [2200, "used"],
  "Mixed English paperbacks, set of 12": [1100, "used"],
  "Bundle of used novels from Nilkhet, 20 books": [1600, "used"],
  "ASUS VivoBook X556UQ, 8 GB RAM, 1 TB HDD": [28500, "used"],
  "Sony MDR-CD580 wired headphones": [2800, "used"],
  "Samsung Galaxy S6, gold, 32 GB": [6500, "used"],
  "Lenovo G500s laptop, 15.6 inch, 4 GB RAM": [14500, "used"],
  "PlayStation 4 500 GB with one controller": [24000, "used"],
  "Xbox 360 S with controller, all cables": [9500, "used"],
  "Sony WH-CH510 wireless headphones": [3200, "like-new"],
  "Canon PowerShot S110 compact camera": [11000, "used"],
  "Nikon D5300 DSLR with kit lens, low shutter count": [38000, "like-new"],
  "Lenovo ThinkPad T410, Core i5, good battery": [16500, "refurbished"],
  "Old HP Pavilion dv2000 laptop, working": [6500, "used"],
  "iPhone 7 rose gold, 32 GB": [11500, "used"],
  "Ajrak block-print shawl, cotton": [1400, "like-new"],
  "Men's brown leather jacket, size L": [3800, "used"],
  "Vintage Enicar gold-plated wristwatch": [8500, "used"],
  "Vintage 1970s diver-style watch, needs strap": [5500, "used"],
  "Vintage hard-shell suitcase": [2500, "used"],
  "Vintage canvas backpack": [1200, "used"],
  "ASICS running shoes, size 41": [3500, "like-new"],
  "Men's leather boots, size 43": [3000, "used"],
  "Men's brown leather derby shoes, size 42": [2600, "like-new"],
  "Canvas messenger bag, vintage": [1500, "used"],
  "Solid acacia wood coffee table": [9500, "like-new"],
  "Wooden wardrobe with hanging rail": [14000, "used"],
  "Plastic chair with armrests, set of 4 available": [650, "used"],
  "White bookshelf, 5 shelves, easy to move": [4800, "used"],
  "Wooden showcase and display shelf": [12500, "used"],
  "3+2 sofa set with centre table": [32000, "used"],
  "Tile-top coffee table, solid wood frame": [6500, "used"],
  "Leather office chair on castors": [7500, "used"],
  "Old wooden stool": [800, "used"],
  "Office chair with armrests, adjustable height": [5500, "like-new"],
  "Table fan, 16 inch, three speeds": [1800, "used"],
  "Dehumidifier, good for monsoon season": [9500, "like-new"],
  "Mini fridge, two door, good cooling": [13500, "used"],
  "Tefal steam iron, lightly used": [1900, "like-new"],
  "Microwave oven, older model, fully working": [4500, "used"],
  "Daewoo microwave oven, 20 litre": [6500, "like-new"],
  "Electric rice cooker with steamer tray": [2200, "used"],
  "Rice cooker 1.8 litre, works perfectly": [1800, "used"],
  "Zojirushi coffee maker, 10 cups": [3500, "like-new"],
  "Dyson vacuum cleaner, strong suction": [18000, "refurbished"],
  "Kids bicycle with training wheels": [3800, "used"],
  "Children's tricycle, orange": [1600, "used"],
  "Wooden nesting dolls set": [900, "like-new"],
  "Rubik's cube 3x3, smooth turning": [350, "like-new"],
  "Hot Wheels toy car": [250, "new"],
  "Antique wooden harmonium, pedal operated": [22000, "refurbished"],
  "Walden acoustic guitar with stand": [9500, "used"],
  "Casio CTK-496 keyboard, 61 keys": [8500, "used"],
  "Full size violin, 4/4": [7500, "like-new"],
  "Ibanez GSR180 bass guitar, sunburst": [19500, "used"],
  "Hohner piano accordion, 120 bass": [42000, "refurbished"],
  "Kashmir willow cricket bat, full size": [1200, "used"],
  "Badminton racket, good for beginners": [600, "used"],
  "Badminton racket with shuttlecock": [900, "like-new"],
  "Badminton racket, light and strung": [1500, "like-new"],
  "Vinyl dumbbells, mixed weights": [1800, "used"],
  "Adjustable dumbbell set, 2 x 15 kg": [4500, "like-new"],
  "Football, size 5, used a few times": [900, "like-new"],
  "Gunn and Moore English willow bat with leather ball": [6500, "used"],
  "Bajaj Pulsar NS160, single owner": [145000, "used"],
  "Honda CG125, old but runs smooth": [68000, "used"],
  "Freestyle kick scooter, blue": [2500, "used"],
  "Used car tyres, 15 inch, good tread": [7500, "used"],
  "Vintage chopper bicycle, rideable": [12000, "used"],
  "Bajaj Pulsar 180, 2010 model, papers updated": [85000, "used"],
  "50cc scooter, runs well": [55000, "used"],
  "Vintage Lambretta 125 scooter, restored": [160000, "refurbished"],
};

export const FEATURED = [
  "White bookshelf, 5 shelves, easy to move",
  "PlayStation 4 500 GB with one controller",
  "Bundle of used novels from Nilkhet, 20 books",
  "ASUS VivoBook X556UQ, 8 GB RAM, 1 TB HDD",
  "Vintage Enicar gold-plated wristwatch",
  "Full size violin, 4/4",
  "Electric rice cooker with steamer tray",
  "Zojirushi coffee maker, 10 cups",
  "Football, size 5, used a few times",
];

export const KEEP_LIVE = [
  "iPhone 7 rose gold, 32 GB",
  "Samsung Galaxy S6, gold, 32 GB",
  "Lenovo ThinkPad T410, Core i5, good battery",
  "ASUS VivoBook X556UQ, 8 GB RAM, 1 TB HDD",
  "Sony WH-CH510 wireless headphones",
  "White bookshelf, 5 shelves, easy to move",
  "Office chair with armrests, adjustable height",
  "Walden acoustic guitar with stand",
  "Kids bicycle with training wheels",
  "Electric rice cooker with steamer tray",
];
