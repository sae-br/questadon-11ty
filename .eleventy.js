const fs = require("fs");
const path = require("path");
const { DateTime } = require("luxon");
const eleventyNavigationPlugin = require("@11ty/eleventy-navigation");
const syntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");
const { feedPlugin } = require("@11ty/eleventy-plugin-rss");
const { default: Image, generateHTML } = require("@11ty/eleventy-img");
const markdownIt = require("markdown-it");
const markdownItAnchor = require("markdown-it-anchor");
const { writeZip } = require("./lib/store-zip");

module.exports = function(eleventyConfig) {
  console.log("✅ Loaded .eleventy.js, registering plugins and filters");

  // ✅ RSS Feed Plugin
  eleventyConfig.addPlugin(feedPlugin, {
    type: "atom", // or "rss", "json"
    outputPath: "/feed.xml",
    collection: {
      name: "gardenandprojects", // must match collection name exactly, see Collections below
      limit: 20, // 0 means no limit
    },
    metadata: {
      language: "en",
      title: "Questadon",
      subtitle: "Games, adventures, and behind-the-scenes notes from Sarah Brown (that's me), who plays, runs, and designs tabletop role-playing games.",
      base: "https://questadon.com/",
      author: {
        name: "Sarah Brown",
        email: "", // Optional
      }
    }
  });

  // ✅ Plugins
  eleventyConfig.addPlugin(eleventyNavigationPlugin);
  eleventyConfig.addPlugin(syntaxHighlight);

  // ✅ Markdown with anchor IDs
  const md = markdownIt({ html: true }).use(markdownItAnchor);
  eleventyConfig.setLibrary("md", md); 

  // ✅ Custom filters
  // Front matter dates are midnight UTC; read them in UTC so a post dated
  // July 24 doesn't show as July 23 in a Canadian time zone.
  eleventyConfig.addFilter("readableDate", (dateObj) => {
    return DateTime.fromJSDate(dateObj, { zone: "utc" }).toFormat("MMMM d, yyyy");
  });
  eleventyConfig.addFilter("limit", (array, limit) => {
    return array.slice(0, limit);
  });
  // "Jun 23, 2026" - dates in lists and labels
  eleventyConfig.addFilter("shortDate", (dateObj) => {
    return DateTime.fromJSDate(dateObj, { zone: "utc" }).toFormat("LLL d, yyyy");
  });
  // Up to `limit` items from a collection, leaving out the page at `url`
  // ("More for your table" under a project, the home page's project cards).
  eleventyConfig.addFilter("except", (items, url, limit = Infinity) => {
    return (items || []).filter((item) => item.url !== url).slice(0, limit);
  });
  eleventyConfig.addFilter("year", (dateObj) => {
    return DateTime.fromJSDate(dateObj).toFormat("yyyy");
  });
  // Human-readable size of a site file, read at build time so download pages
  // never quote a stale size. Takes a site URL like "/downloads/foo.pdf".
  eleventyConfig.addFilter("fileSize", (url) => {
    const bytes = fs.statSync(path.join(__dirname, url)).size;
    return `${Math.round(bytes / 1e6)} MB`;
  });

  // Email address that bots scraping the HTML can't read. The page only
  // contains "hello [at] questadon.com"; assets/nav.js turns it into a real
  // mailto link in the browser. Usage: {% email %} or {% email "privacy" %}
  eleventyConfig.addShortcode("email", (user) =>
    `<span class="js-email" data-user="${user || "hello"}" data-domain="questadon.com">${user || "hello"} [at] questadon.com</span>`
  );

  // ✅ Image shortcode
  eleventyConfig.addShortcode("image", async function(src, alt, sizes = "900px") {
    let metadata = await Image(src, {
      widths: [450, 900, 1800],
      formats: ["webp", "png"],
      outputDir: "./_site/img/",
      urlPath: "/img/",
    });

    let imageAttributes = {
      alt,
      sizes,
      loading: "lazy",
      decoding: "async",
    };

    return generateHTML(metadata, imageAttributes);
  });

  // ✅ Hero picture: a wide plate plus an optional tall crop swapped in on
  //    narrow screens, so hero art stays a usable size in portrait.
  eleventyConfig.addShortcode("heroPicture", async function(src, tallSrc, alt, opts) {
    opts = opts || {};
    const sizes = opts.sizes || "100vw";
    const breakpoint = opts.breakpoint || "860px";
    const common = { formats: ["webp", "jpeg"], outputDir: "./_site/img/", urlPath: "/img/" };

    const wide = await Image(src, { widths: [800, 1200, 1800, 2400], ...common });
    const tall = tallSrc ? await Image(tallSrc, { widths: [500, 800, 1200], ...common }) : null;

    const sources = [];
    if (tall) {
      for (const fmt of Object.keys(tall)) {
        const entries = tall[fmt];
        sources.push(`<source media="(max-width: ${breakpoint})" type="${entries[0].sourceType}" srcset="${entries.map(e => e.srcset).join(", ")}" sizes="${sizes}">`);
      }
    }
    const formats = Object.keys(wide);
    for (const fmt of formats.slice(0, -1)) {
      const entries = wide[fmt];
      sources.push(`<source type="${entries[0].sourceType}" srcset="${entries.map(e => e.srcset).join(", ")}" sizes="${sizes}">`);
    }

    const fallback = wide[formats[formats.length - 1]];
    const last = fallback[fallback.length - 1];
    const attrs = [
      `src="${last.url}"`,
      `alt="${(alt || "").replace(/"/g, "&quot;")}"`,
      `width="${last.width}"`,
      `height="${last.height}"`,
      `srcset="${fallback.map(e => e.srcset).join(", ")}"`,
      `sizes="${sizes}"`,
      `loading="${opts.eager ? "eager" : "lazy"}"`,
      `decoding="async"`,
    ];
    if (opts.eager) attrs.push(`fetchpriority="high"`);

    return `<picture>${sources.join("")}<img ${attrs.join(" ")}></picture>`;
  });

  // ✅ Book spread: a wide two-page image at content width, wrapped in a link
  //    to the full-size file so readers can open it to read the page. The
  //    "auto" width keeps the original size for that link.
  eleventyConfig.addShortcode("spreadImage", async function(src, alt) {
    const metadata = await Image(src, {
      widths: [800, 1400, "auto"],
      formats: ["webp", "jpeg"],
      outputDir: "./_site/img/",
      urlPath: "/img/",
    });
    const full = metadata.jpeg[metadata.jpeg.length - 1];
    const picture = generateHTML(metadata, {
      alt,
      sizes: "(max-width: 920px) 100vw, 760px",
      loading: "lazy",
      decoding: "async",
    });
    return `<a class="product-spread__link" href="${full.url}" target="_blank" rel="noopener">${picture}<span class="product-spread__hint eyebrow">View full size</span></a>`;
  });

  // ✅ Art image: a photo or illustration in page content, as webp + jpeg.
  //    (The `image` shortcode makes PNGs, which are heavy for photos.)
  eleventyConfig.addShortcode("artImage", async function(src, alt, sizes = "(max-width: 920px) 100vw, 760px") {
    const metadata = await Image(src, {
      widths: [800, 1400, 2000],
      formats: ["webp", "jpeg"],
      outputDir: "./_site/img/",
      urlPath: "/img/",
    });
    return generateHTML(metadata, { alt, sizes, loading: "lazy", decoding: "async" });
  });

  // ✅ Small image: a logo or icon shown at a fixed CSS width, made at 1x and
  //    2x only. The `image` shortcode's smallest size is 450px, which is
  //    several times too heavy for a 150px logo on a phone on venue wifi.
  //    Loaded eagerly: it's meant for the top of a page.
  eleventyConfig.addShortcode("smallImage", async function(src, alt, cssWidth) {
    const metadata = await Image(src, {
      widths: [cssWidth, cssWidth * 2],
      formats: ["webp", "png"],
      outputDir: "./_site/img/",
      urlPath: "/img/",
    });
    return generateHTML(metadata, { alt, sizes: `${cssWidth}px`, decoding: "async" });
  });

  // ✅ Serverless functions live in the repo root alongside content, so keep
  //    Eleventy out of them (input dir is the project root).
  eleventyConfig.ignores.add("netlify/**");
  // Build helpers, not pages.
  eleventyConfig.ignores.add("lib/**");
  // Repo notes and print files (QR codes) aren't site pages.
  eleventyConfig.ignores.add("README.md");
  eleventyConfig.ignores.add("print/**");

  // ✅ Passthrough files
  eleventyConfig.addPassthroughCopy("assets");
  // Downloadable files (Quick Start zip, etc.) - copied verbatim to /downloads/.
  eleventyConfig.addPassthroughCopy("downloads");
  eleventyConfig.addPassthroughCopy("favicon.ico");
  eleventyConfig.addPassthroughCopy("favicon-96x96.png");
  eleventyConfig.addPassthroughCopy("favicon.svg");
  eleventyConfig.addPassthroughCopy("apple-touch-icon.png");
  eleventyConfig.addPassthroughCopy("site.webmanifest");

  // ✅ "Download all" zips for the adventure resources pages. Written straight
  //    into the built site, never into downloads/, so the source folders only
  //    ever hold the real files. Paths and sizes come from _data/adventures.js.
  eleventyConfig.on("eleventy.after", ({ dir }) => {
    delete require.cache[require.resolve("./_data/adventures.js")];
    for (const adventure of require("./_data/adventures.js")) {
      if (!adventure.zip) continue;
      const outPath = path.join(dir.output, adventure.zip.file);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      writeZip(outPath, adventure.resources.map((item) => ({ name: item.fileName, path: item.sourcePath })));
    }
  });

  // ✅ Collections
  eleventyConfig.addCollection("posts", (collection) => {
    return collection
      .getFilteredByGlob("./posts/**/*.md")
      .filter((item) => !item.data.eleventyExcludeFromCollections && !item.inputPath.endsWith("index.md"))
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("projects", (collection) => {
    return collection
      .getFilteredByGlob("./projects/**/*.md")
      .filter((item) => !item.data.eleventyExcludeFromCollections && !item.inputPath.endsWith("index.md"))
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("gardenandprojects", (collection) => {
    return [
      ...collection
        .getFilteredByGlob([
          "./posts/**/*.md",
          "./projects/**/*.md",
        ])
        .filter((item) => !item.data.eleventyExcludeFromCollections && !item.inputPath.endsWith("index.md"))
        .sort((a, b) => b.date - a.date),
    ];
  });

  return {
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    dataTemplateEngine: "njk"
  };
};