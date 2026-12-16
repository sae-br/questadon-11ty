// Everything editable on the Holiday Bazaar page (/market/, market.njk):
// event details, copy, links, prices and on/off switches. The template never
// needs to change for a content update.
//
// The QR code on the table cards points at /r/market/ (market-qr.njk), which
// counts the scan and forwards here with UTM tags.
//
// URLS: paste plain URLs. The template adds the tracking itself (UTM tags on
// StoryForge links, the ref tag on the Kickstarter link), so
// don't add your own. A link left as "" is a placeholder: local builds and
// deploy previews show a pink "TODO" marker, production shows nothing (or
// the fallback described next to it).
//
// Fields ending in `Html`, and checkbox labels, may use <em> and <strong>.
//
// The page shows the sections in the order they appear in this file (the
// welcome always first). Move a whole block to move its section.

module.exports = {
  // ---- Event -------------------------------------------------------------
  event: {
    name: "TTRPG Holiday Bazaar",
    venue: "Ravenwood Tabletop",
    city: "Kitchener",
    date: "Saturday, December 19, 2026",
  },

  // Page <title> and the (unlisted) share preview.
  title: "Thanks for stopping by | Questadon",
  description: "Enter the draw for the Final Light Digital Bundle, get the free Quick Start, and hear about Final Light one-shots at Ravenwood Tabletop.",

  // ---- Welcome --------------------------------------------------------
  welcome: {
    heading: "Thanks for visiting Questadon!",
    tagline: "Here to help humans play.",
  },

  // ---- Buy Final Light --------------------------------------------------
  buy: {
    heading: "Buy Final Light now",
    blurbHtml: "Buy the Core Book and adventure zines on StoryForge—digital versions available immediately!",
    // One button per link. Empty url = placeholder.
    links: [
      { label: "Final Light on StoryForge", url: "https://www.storyforgerpg.com/shop/sarahbrown/final-light-complete-collection" },
    ],
    // UTM tags added to every StoryForge link.
    utm: "utm_source=questadon&utm_medium=referral&utm_campaign=market-2026",
    noteHtml: "Buying at the table? Show me your confirmation for a signed <em>Final Light</em> card.",
  },

  // ---- Potions book -----------------------------------------------------
  potions: {
    heading: "Advanced Potion Craft",
    blurbHtml: "<em>Advanced Potion Craft: Gather, Brew &amp; Discover Potions in 5E</em> is coming to Kickstarter soon.",
    // true: show the follow button (needs prelaunchUrl).
    // false: hide it and point to the Potions checkbox in the form instead.
    prelaunchLive: true,
    prelaunchUrl: "https://www.kickstarter.com/projects/heysarahbrown/advanced-potion-craft-gather-brew-and-discover-potions-in-5e",
    // Kickstarter's own referral tag, so the visits show up in the
    // campaign's referrer report.
    kickstarterRef: "d4xx23",
    button: "Follow the prelaunch",
    fallbackHtml: "Want to hear when it launches? Tick <strong><em>Advanced Potion Craft</em> updates</strong> in the form below.",
  },

  // ---- One-shots at Ravenwood -------------------------------------------
  // Interest only: the link jumps to the one-shot checkbox in the form.
  oneshot: {
    heading: "Final Light one-shots at Ravenwood",
    introHtml: "I am a staff game facilitator at Ravenwood Tabletop, and I’m booking in-person <em>Final Light</em> games soon. (And also running other games, if you want to come play D&D or Daggerheart let's talk!)",
    linkHtml: "Tick <strong>one-shots at Ravenwood</strong> in the form below and I’ll send you the details. No commitment.",
  },

  // ---- Signup form ------------------------------------------------------
  // Each checkbox's `interest` is the name subscribe.mjs knows it by, which
  // decides the EmailOctopus tag (tags live in netlify/lib/emailoctopus.mjs):
  //   draw       -> Holiday Bazaar 2026 Draw
  //   quickstart -> Final Light QS (sends the Quick Start automation)
  //   potions    -> Potions Updates
  //   oneshot    -> Ravenwood One-Shot Interest
  // (The function also knows `release`, Final Light Notify Release, used by
  // the Final Light page's own form; it's not offered here.)
  // Every signup also gets holiday-bazaar-2026. Reorder, relabel, or untick
  // `checked` freely; don't change `interest` or `id` unless you change the
  // function too (the Potions and one-shot sections link to their ids).
  signup: {
    heading: "Win the Final Light Digital Bundle!",
    introHtml: "Enter the draw and join the Questadon email list. Tick anything else you’d like too.",
    legend: "Sign me up for…",
    button: "Enter the draw",
    interests: [
      { interest: "draw", id: "interest-draw", label: "The draw for the <em>Final Light</em> Digital Bundle", checked: true },
      { interest: "quickstart", id: "interest-quickstart", label: "The free <em>Final Light</em> Quick Start", checked: true },
      { interest: "potions", id: "interest-potions", label: "<em>Advanced Potion Craft</em> (D&amp;D 5E) updates", checked: false },
      { interest: "oneshot", id: "interest-oneshot", label: "Info about <em>Final Light</em> one-shots at Ravenwood", checked: false },
    ],
    // Under the button. One line each.
    consentHtml: [
      "Signing up adds you to the Questadon mailing list. You can unsubscribe any time.",
      "Ticking the one-shot box just gets you the details. No commitment.",
      "The draw winner is picked after the event and contacted by email.",
    ],
    // Replaces the form after a successful signup. The script adds a line
    // underneath about the draw, the Quick Start or the confirmation email.
    successHeading: "You’re in. Thanks!",
  },

  // ---- Follow along ---------------------------------------------------
  follow: {
    heading: "Follow along",
    instagram: { handle: "@questadon", url: "https://www.instagram.com/questadon" },
    // Leave "" to use the site's Discord invite (discordUrl in _data/site.js).
    discordUrl: "",
    discordLabel: "Join the Questadon Discord",
  },
};
