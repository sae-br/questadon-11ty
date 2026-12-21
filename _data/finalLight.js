// Structured content for the Final Light product page
// (projects/final-light-ttrpg.md). Anything that repeats, or that needs filling
// in later (prices, store URLs, images), lives here so the page template never
// has to change.
//
// Copy is final: keep curly quotes (’ “ ”), en dashes in ranges (2–4) and
// unspaced em dashes (word—word) exactly as they are.
//
// Fields that hold HTML (`html`, `answerHtml`) may use <em> for titles.

const site = require("./site.js");

// Book spreads. `src` is a path for the image pipeline, e.g.
// "./assets/post-images/final-light/spread-14-15.jpg". Until a file is set,
// the page shows a marked placeholder on local builds and deploy previews and
// nothing at all in production.
const spreads = {
  opener: {
    src: "./assets/post-images/final-light/spread-14-15-just-humans-wearing-backpacks.jpg",
    label: "Spread pp. 14–15",
    alt: "Core Book spread: “Just Humans Wearing Backpacks” with an illustrated survivor holding a flashlight, and “Narrative Play and Encounters”",
  },
  scavenging: {
    src: "./assets/post-images/final-light/spread-24-25-health-and-scavenging.jpg",
    label: "Spread pp. 24–25",
    alt: "Core Book spread: Health Levels and Scavenging rules, with a worked example showing a d20 and four d4s",
  },
  encounters: {
    src: "./assets/post-images/final-light/spread-50-51-areas-and-visibility.jpg",
    label: "Spread pp. 50–51",
    alt: "Core Book spread: Areas & Movement and Visibility & Line of Sight, with an encounter map of a store",
  },
  stakes: {
    src: "./assets/post-images/final-light/spread-16-17-characters-and-personal-stakes.jpg",
    label: "Spread pp. 16–17",
    alt: "Core Book spread: Characters & Personal Stakes, with a partly filled character sheet and its Personal Stakes section covered by a note reading “Secret Stuff”",
  },
};

// The Local Anaesthetic actual play. The ID is the part after "v=" in the
// YouTube URL (youtube.com/watch?v=HE4DHv3toXA).
const video = {
  youtubeId: "HE4DHv3toXA",
  title: "Final Light: Local Anaesthetic actual play",
};

// Everything is sold on StoryForge. Paste plain product URLs here: `store()`
// adds the tracking tags, so StoryForge's referrer report and GA4 can tell
// this page's clicks apart from the market page's (_data/market.js), and
// `utm_content` says which part of the page the click came from.
// Prices and formats live on StoryForge only: never copy them here, or the
// two will drift.
const storyforge = {
  shopUrl: "https://www.storyforgerpg.com/shop/sarahbrown",
  utm: "utm_source=questadon&utm_medium=referral&utm_campaign=final-light-page",
};

function store(url, placement) {
  return `${url}${url.includes("?") ? "&" : "?"}${storyforge.utm}&utm_content=${placement}`;
}

// The adventure cards. No covers: the page shows all four in one image just
// above them. `url` is the adventure's own StoryForge page, linked from its
// card.
const adventures = [
  {
    title: "Maid of the Mist",
    place: "Niagara Falls, Canada",
    blurb: "Winter is coming, and the hydro grid the settlement’s medical centre relies on has gone down. What went wrong? You’ll have to travel to New Falls to find out—and you’ll find far more than you bargained for.",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/maid-of-the-mist-a-final-light-adventure",
  },
  {
    title: "No Place Like Home",
    place: "Jasper National Park, Canada",
    blurb: "Far from the cities, far from the people, there might be somewhere safe. But deep in the Rockies the world has changed too. Will you find what you’re looking for—or will something else find you?",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/no-place-like-home-a-final-light-adventure",
  },
  {
    title: "Terminal Departure",
    place: "Kansas City, United States",
    blurb: "A mid-America transportation hub is now the front line of a faction war. Precious cargo came in on the train. Now it’s a race to survive, through the dead and the living.",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/terminal-departure-a-final-light-adventure",
  },
  {
    title: "The Walls Around Us",
    place: "Castillo de Ponferrada, Spain",
    blurb: "An old Templar castle, and the faction that turned it into the last safe place for miles. Getting inside requires rigorous search and vetting... but that might be the easy part. These walls keep a lot of things in.",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/the-walls-around-us-a-final-light-adventure",
  },
].map((adventure) => ({ ...adventure, buyUrl: store(adventure.url, "adventure-card") }));

// The "Get Final Light" choices, in page order. `featured` marks the one to
// start with. `id` is the GA4 outbound-click label.
const products = [
  {
    id: "complete-collection",
    featured: true,
    kicker: "Start here",
    name: "The Complete Collection",
    html: "The Core Book and all four adventures, plus VTT tokens and assets you can only get in this bundle. Digital, or with the hardcover and printed zines.",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/final-light-complete-collection",
  },
  {
    id: "core-book",
    kicker: "Just the game",
    name: "The Core Book",
    html: "The complete rules, Personal Stakes, the Epic Items Compendium, the Game Master Guide, and a single-session adventure to learn the game. PDF or hardcover.",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/final-light-core-book",
  },
  {
    id: "adventure-collection",
    kicker: "Already have the Core Book?",
    name: "The Adventure Collection",
    html: "All four adventures, ready to run, as PDFs or printed zines. Needs the Core Book.",
    url: "https://www.storyforgerpg.com/shop/sarahbrown/final-light-adventure-collection",
  },
].map((product) => ({ ...product, buyUrl: store(product.url, "buy-section") }));

// One source for the visible FAQ and its FAQPage JSON-LD, so they can't drift.
const faq = [
  {
    question: "Who’s it for?",
    answerHtml: "Groups who want tense, nerve-wracking survival over heroic power fantasy: fast encounters that burn through inventory, not hit points; roleplay that matters mechanically; short campaigns with emotional weight.",
  },
  {
    question: "How many people, and how long?",
    answerHtml: "<em>Final Light</em> runs in 3–5 sessions with 2–4 players plus a GM. It’s built to be short and sharp.",
  },
  {
    question: "What do I need to bring?",
    answerHtml: "Two d20s, four d4s, six d6s, a coin, pencil and eraser.",
  },
  {
    question: "Is it hard to learn?",
    answerHtml: "<em>Final Light</em> will feel familiar to play for anyone who has played <em>Dungeons &amp; Dragons</em>, <em>Pathfinder</em>, or other d20-based games.",
  },
  {
    question: "Is this a rules-light game?",
    answerHtml: "Nope. This game is built with medium crunch. The mechanics are there to make the world feel dangerous and believable and personal.",
  },
  {
    question: "Can I run a long campaign?",
    answerHtml: "I created <em>Final Light</em> specifically to be played in short-form adventures. But I do think it could be fun to link some together, and give some suggestions about that in the Core Book.",
  },
  {
    question: "Can I write my own adventures?",
    answerHtml: "You can! A guide for game masters is included.",
  },
  {
    question: "How dark does it get?",
    answerHtml: "<em>Final Light</em> deals with death and grief, body horror, amputation, infection and pandemic, violence between humans, anxiety and panic, chronic and terminal illness, and other sensitive topics. It might not be for everyone, or might not be for people in every season. Each table should discuss what they do and don't want to see in the story they tell.",
  },
];

// Structured data. Product has no `offers`: prices live only on StoryForge,
// and offers copied here would go stale. The image matches the page's social share image
// (`image` in projects/final-light-ttrpg.md front matter).
const productImage = "/assets/post-images/final-light/final-light-core-book-quote.jpg";

function plainText(html) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&");
}

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Product",
      name: "Final Light",
      description: "A survival-horror TTRPG for telling short, high-stakes zombie stories like The Last of Us, Train to Busan, 28 Days Later, and more.",
      brand: { "@type": "Brand", name: "Questadon" },
      image: site.url + productImage,
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: plainText(item.answerHtml) },
      })),
    },
  ],
};

module.exports = { spreads, video, storyforge, adventures, products, faq, jsonLd };
