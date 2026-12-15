/**
 * Signups: the Final Light Quick Start, "notify me at release", and the
 * Holiday Bazaar page (/market/), which can ask for several things at once.
 *
 * A form says what it's for with `interest` (see INTERESTS below), or with
 * `interests`, a list, to ask for several in one go. The Quick Start is the
 * default, so a form that sends nothing behaves exactly as before. A form can
 * also name a `source` (see SOURCES): its tag goes on every signup from it,
 * whatever was ticked. Tags only ever come from these two tables, never
 * straight from the request.
 *
 * Quick Start:
 *
 * Subscribes an address to the EmailOctopus audience and tags it for the
 * tag-triggered automation that sends the Quick Start.
 *
 * Which tag depends on whether the contact can receive email yet. Automations
 * only run for subscribed contacts, so tagging someone who is still pending
 * their double opt-in spends the trigger while they are ineligible - and
 * confirming afterwards adds no tag, so nothing ever fires. Those contacts get
 * PENDING_TAG instead, and eo-webhook.mjs swaps it for the real TAG the moment
 * they confirm. Both names live in ../lib/emailoctopus.mjs.
 *
 * EmailOctopus v2 (https://emailoctopus.com/api-documentation/v2):
 *   - auth is `Authorization: Bearer <key>` (v1's api_key-in-body is legacy)
 *   - PUT /lists/{id}/contacts is an upsert, so one call could both create and
 *     tag. We deliberately don't do that: an upsert has to send a `status`, and
 *     that status would also be applied to people who already exist - flipping
 *     an unsubscribe back to subscribed, or promoting a pending contact past
 *     their double opt-in confirmation. So we read the contact first and only
 *     send `status` when we're actually creating one.
 *   - a contact can be addressed by an MD5 hash of its lowercased address
 *   - `tags` is an object of name -> boolean, and tags not named in it are left
 *     alone, so adding ours never disturbs a contact's existing tags
 */

import { createHash } from "node:crypto";

import {
  TAG,
  PENDING_TAG,
  RELEASE_TAG,
  POTIONS_TAG,
  ONESHOT_TAG,
  DRAW_TAG,
  MARKET_SOURCE_TAG,
  env,
  eo,
  statusOf,
} from "../lib/emailoctopus.mjs";

// What a signup is for, and the tag it gets. `pendingTag` is only for tags an
// automation listens to: those must wait for double opt-in (see the header
// above). A tag nothing listens to goes on straight away.
const INTERESTS = {
  quickstart: { tag: TAG, pendingTag: PENDING_TAG },
  release: { tag: RELEASE_TAG },
  potions: { tag: POTIONS_TAG },
  oneshot: { tag: ONESHOT_TAG },
  draw: { tag: DRAW_TAG },
};

// Where a signup came from: its tag, and where the no-JS reply page links
// back to. A request with no source is one of the Final Light forms.
const SOURCES = {
  market: { tag: MARKET_SOURCE_TAG, page: "/market/", heading: "Questadon" },
};

const SIGNUP_PAGE = "/projects/final-light-ttrpg/";

// EmailOctopus's built-in first-name field.
const NAME_FIELD = "FirstName";

// The list's double opt-in setting effectively never changes, so remember it
// for the life of the container instead of looking it up on every submit.
let doubleOptInCache = null;

export const config = {
  path: "/api/subscribe",
  // Netlify rejects anything over this with a 429 before the function runs.
  // Generous for a person (a typo and a retry or two), useless to a script
  // hammering from one address. Distributed bots get past it, which is what
  // the Turnstile check below is for.
  rateLimit: {
    // 20 rather than 5: at an in-person event everyone on the venue's wifi
    // can share one public IP, and a busy table can easily send five a minute.
    windowLimit: 20,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export default async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  // Trimmed: a stray newline pasted into a dashboard env var makes a malformed
  // Bearer header (401) or a %0A in the list URL (400), both of which surface
  // as an identical, unhelpful 502.
  const EO_API_KEY = env("EO_API_KEY");
  const EO_LIST_ID = env("EO_LIST_ID");
  if (!EO_API_KEY || !EO_LIST_ID) {
    console.error("subscribe: EO_API_KEY and/or EO_LIST_ID is not set");
    return json({ error: "The signup form isn't configured yet." }, 500);
  }

  const submission = await readSubmission(req);
  if (!submission) {
    return json({ error: "Invalid request." }, 400);
  }

  // Browsers that ran our JS post JSON; a no-JS native form post arrives
  // form-encoded, and those get HTML back instead of a raw JSON dump.
  const wantsHtml = submission.encoding === "form";

  // Honeypot. Bots fill in every field they can find, so a value here means we
  // report success without touching the list - a real error would invite a retry.
  if (submission.company) {
    return respond(wantsHtml, { ok: true, state: "created", pending: false, source: submission.source });
  }

  const source = submission.source ? SOURCES[submission.source] : null;
  if (submission.source && !source) {
    return respond(wantsHtml, { error: "Invalid request." }, 400);
  }

  // A form with a source may send no interests at all (just "add me to the
  // list"); the Final Light forms fall back to the Quick Start as before.
  const interests = submission.interests.length
    ? [...new Set(submission.interests)]
    : source
      ? []
      : ["quickstart"];
  if (interests.some((name) => !INTERESTS[name])) {
    return respond(wantsHtml, { error: "Invalid request." }, 400);
  }
  const meta = { interest: interests[0] || "", interests, source: submission.source };

  const email = submission.email;
  if (!isEmailAddress(email)) {
    return respond(wantsHtml, { error: "Please enter a valid email address.", ...meta }, 400);
  }

  // Bot check. Off until TURNSTILE_SECRET_KEY is set, so deploying this before
  // the keys exist changes nothing. Checked before EmailOctopus is touched:
  // a bot that fails here never causes a confirmation email to a stranger.
  const turnstileSecret = env("TURNSTILE_SECRET_KEY");
  if (turnstileSecret) {
    const ip = req.headers.get("x-nf-client-connection-ip") || "";
    const human = await passesTurnstile(submission.turnstile, ip, turnstileSecret);
    if (!human) {
      return respond(
        wantsHtml,
        { error: "Couldn't confirm you're not a bot. Please reload the page and try again.", ...meta },
        403
      );
    }
  }

  try {
    const result = await subscribe(email, EO_LIST_ID, {
      interests: interests.map((name) => INTERESTS[name]),
      sourceTag: source?.tag,
      name: submission.name,
    });
    return respond(wantsHtml, { ...result.body, ...meta }, result.status);
  } catch (err) {
    console.error("subscribe: unexpected failure", err);
    return respond(wantsHtml, { error: "Something went wrong. Please try again.", ...meta }, 502);
  }
};

/**
 * The tags to apply, as EmailOctopus wants them (name -> true). A tag with a
 * pendingTag (the Quick Start) gets the placeholder while the contact is
 * pending; everything else goes on as-is.
 */
function tagsFor(interests, sourceTag, isPending) {
  const tags = {};
  for (const { tag, pendingTag } of interests) {
    tags[isPending && pendingTag ? pendingTag : tag] = true;
  }
  if (sourceTag) tags[sourceTag] = true;
  return tags;
}

async function subscribe(email, listId, { interests, sourceTag, name }) {
  const contactId = createHash("md5").update(email).digest("hex");
  const existing = await eo(`/lists/${encodeURIComponent(listId)}/contacts/${contactId}`);

  if (existing.status === 200) {
    // Someone who opted out doesn't get quietly opted back in, and doesn't get
    // tagged either - the tag is what triggers the automation to email them.
    if (existing.payload?.status === "unsubscribed") {
      return {
        status: 200,
        body: {
          ok: false,
          state: "unsubscribed",
          message:
            "That address unsubscribed from the list, so I can't add it back from here. " +
            "Sign up again from the newsletter box on the home page if you'd like back in.",
        },
      };
    }

    // Already on the list: add the tags and say nothing about status, so their
    // existing subscribed/pending state is left exactly as it was. Their name
    // isn't touched either: what's on file already wins over a new form.
    //
    // Someone still awaiting confirmation gets the placeholder - tagging them
    // for real here would spend the automation's trigger while they cannot
    // receive it. The webhook promotes them when they confirm.
    const isPending = statusOf(existing.payload) === "pending";
    const tagged = await eo(`/lists/${encodeURIComponent(listId)}/contacts/${contactId}`, {
      method: "PUT",
      body: { tags: tagsFor(interests, sourceTag, isPending) },
    });
    if (!tagged.ok) return upstreamFailure("tagging an existing contact", tagged);

    return { status: 200, body: { ok: true, state: "tagged", pending: isPending } };
  }

  if (existing.status === 404) {
    const pending = await usesDoubleOptIn(listId);
    const created = await eo(`/lists/${encodeURIComponent(listId)}/contacts`, {
      method: "PUT",
      body: {
        email_address: email,
        // Placeholder while pending; the webhook swaps it for TAG on
        // confirmation. With double opt-in off they are subscribed straight
        // away, so the real tag can go on now and the automation fires.
        tags: tagsFor(interests, sourceTag, pending),
        status: pending ? "pending" : "subscribed",
        ...(name ? { fields: { [NAME_FIELD]: name } } : {}),
      },
    });
    if (!created.ok) return upstreamFailure("creating a contact", created);

    return { status: 200, body: { ok: true, state: "created", pending } };
  }

  return upstreamFailure("looking up a contact", existing);
}

/**
 * Ask Cloudflare whether a Turnstile token is genuine and unused.
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 *
 * Fails closed: if Cloudflare can't be reached, the signup is refused rather
 * than waved through, since waving through is exactly what a bot wants.
 */
async function passesTurnstile(token, ip, secret) {
  if (!token) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetch(TURNSTILE_VERIFY_URL, { method: "POST", body });
    const result = await res.json();
    if (!result.success) {
      console.log(`subscribe: Turnstile rejected a signup: ${(result["error-codes"] || []).join(", ")}`);
    }
    return Boolean(result.success);
  } catch (err) {
    console.error("subscribe: could not reach Turnstile, refusing the signup", err);
    return false;
  }
}

async function usesDoubleOptIn(listId) {
  if (doubleOptInCache !== null) return doubleOptInCache;

  const list = await eo(`/lists/${encodeURIComponent(listId)}`);
  // Fail safe: if the setting can't be read, assume double opt-in so nobody is
  // ever marked subscribed without confirming. Not cached, so a blip doesn't stick.
  if (!list.ok) {
    console.error("subscribe: could not read double_opt_in, defaulting to pending");
    return true;
  }

  doubleOptInCache = Boolean(list.payload?.double_opt_in);
  return doubleOptInCache;
}


/**
 * Log the upstream detail, hand the visitor something generic.
 *
 * Every misconfiguration looks like the same 502 from the browser, so name the
 * likely cause in the log. Verified against the live API:
 *   401 "Invalid key."       -> EO_API_KEY wrong or revoked
 *   400 "Bad request."       -> EO_LIST_ID malformed, or not a real list
 *   404 "Contact not found." -> genuinely absent contact (handled before here)
 */
function upstreamFailure(what, res) {
  let hint = "";
  if (res.status === 401 || res.status === 403) {
    // "the keys match" is easy to believe and hard to verify by eye. Fingerprint
    // the key so it can be compared against the local one without ever logging
    // the secret itself:  printf %s "$EO_API_KEY" | shasum -a 256
    const raw = process.env.EO_API_KEY || "";
    const key = env("EO_API_KEY");
    const fingerprint = createHash("sha256").update(key).digest("hex").slice(0, 12);
    hint =
      ` | EO_API_KEY sha256=${fingerprint} length=${key.length}` +
      ` had_surrounding_whitespace=${raw !== key} - if this fingerprint differs` +
      ` from your local key, Netlify is holding a different value`;
  } else if (res.status === 400) {
    hint = " | check EO_LIST_ID is the complete list UUID";
  }
  console.error(
    `subscribe: EmailOctopus rejected ${what}: ${res.status} ${res.payload?.detail || ""}${hint}`
  );

  const tooMany = res.status === 429;
  return {
    status: tooMany ? 429 : 502,
    body: {
      error: tooMany
        ? "Too many signups at once. Give it a moment and try again."
        : "Something went wrong signing you up. Please try again.",
    },
  };
}

async function readSubmission(req) {
  const type = req.headers.get("content-type") || "";

  try {
    if (type.includes("application/json")) {
      const body = await req.json();
      return {
        encoding: "json",
        email: normalise(body?.email),
        company: normalise(body?.company),
        interests: interestList(Array.isArray(body?.interests) ? body.interests : [body?.interest]),
        source: normalise(body?.source),
        name: cleanName(body?.name),
        // Not normalise()d: the token is case-sensitive.
        turnstile: typeof body?.turnstile === "string" ? body.turnstile.trim() : "",
      };
    }

    if (type.includes("form-urlencoded") || type.includes("multipart/form-data")) {
      const form = await req.formData();
      return {
        encoding: "form",
        email: normalise(form.get("email")),
        company: normalise(form.get("company")),
        // Checkboxes send one `interest` per ticked box.
        interests: interestList(form.getAll("interest")),
        source: normalise(form.get("source")),
        name: cleanName(form.get("name")),
        // Turnstile names its hidden input; case-sensitive, so not normalise()d.
        turnstile: String(form.get("cf-turnstile-response") || "").trim(),
      };
    }
  } catch {
    return null;
  }

  return null;
}


function normalise(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** Interest names, normalised, blanks dropped. At most a handful exist, so a
 *  longer list is junk and gets cut short (and then fails validation). */
function interestList(values) {
  return values.slice(0, 10).map(normalise).filter(Boolean);
}

/** A person's name as typed: trimmed, control characters and runs of spaces
 *  removed, and capped well under anything EmailOctopus would refuse. */
function cleanName(value) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 100);
}

function isEmailAddress(value) {
  return value.length > 0 && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function respond(wantsHtml, body, status = 200) {
  return wantsHtml ? html(body, status) : json(body, status);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

/** No-JS fallback: a plain confirmation page rather than a screenful of JSON. */
function html(body, status = 200) {
  const message = body.error || body.message || messageFor(body);
  const source = SOURCES[body.source];
  const heading = source
    ? source.heading
    : body.interest === "release"
      ? "Final Light"
      : "Final Light Quick Start";
  const backLink = source
    ? `<a href="${source.page}">Back</a>`
    : `<a href="${SIGNUP_PAGE}">Back to Final Light</a>`;
  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${heading}</title>
<style>
  body { margin: 0; padding: 3rem 1.5rem; font-family: system-ui, sans-serif; line-height: 1.6; }
  main { max-width: 34rem; margin: 0 auto; }
</style>
</head>
<body>
<main>
<h1>${heading}</h1>
<p>${escapeHtml(message)}</p>
<p>${backLink}</p>
</main>
</body>
</html>`;

  return new Response(page, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function messageFor(body) {
  if (!body.ok) return "Something went wrong. Please try again.";
  if (SOURCES[body.source]) {
    const interests = body.interests || [];
    const quickstart = interests.includes("quickstart");
    const draw = interests.includes("draw")
      ? "You're entered in the draw for the Final Light Digital Bundle. I'll email the winner after the bazaar. "
      : "";
    if (body.pending) {
      return draw + (quickstart
        ? "Check your inbox for a confirmation email. The Quick Start follows once you've confirmed."
        : "Check your inbox for a confirmation email to finish signing up.");
    }
    return draw + (quickstart
      ? "The Quick Start is on its way."
      : "You're on the list. Thanks for stopping by!");
  }
  if (body.interest === "release") {
    if (body.pending) {
      return "Almost there - check your inbox for a confirmation email. Once you've confirmed, you'll hear from me when Final Light goes on sale.";
    }
    return "You're on the list. I'll email you when Final Light goes on sale.";
  }
  if (body.pending) {
    return "Almost there - check your inbox for a confirmation email. The Quick Start follows once you've confirmed.";
  }
  return "You're on the list. The Quick Start is on its way.";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
  });
}
