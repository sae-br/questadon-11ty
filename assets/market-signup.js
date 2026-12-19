// Holiday Bazaar page (/market/). Progressive enhancement only: without this
// file the form still posts natively to /api/subscribe and gets an HTML reply.
//
// Sends name, email and every ticked interest in one request; the function
// turns each interest into an EmailOctopus tag and adds the market's own
// source tag. On success the form is swapped for a thank-you message.
(function () {
  "use strict";

  var form = document.querySelector(".market-signup");
  if (!form || form.dataset.bound) return;
  form.dataset.bound = "true";

  var success = document.querySelector(".success");
  var successMessage = document.querySelector(".success__message");
  var submit = form.querySelector('button[type="submit"]');
  var status = form.querySelector(".status");
  var submitLabel = submit.textContent;
  var captcha = form.querySelector(".cf-turnstile");

  // Cloudflare Turnstile, only when the page has a widget (site key set).
  if (captcha) {
    var script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  function track(name, params) {
    if (typeof gtag === "function") gtag("event", name, params);
  }

  function setStatus(message, isError) {
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(isError));
  }

  function checkedInterests() {
    var boxes = form.querySelectorAll('input[name="interest"]:checked');
    return Array.prototype.map.call(boxes, function (box) { return box.value; });
  }

  function messageFor(body, interests) {
    var draw = interests.indexOf("draw") !== -1;
    var quickstart = interests.indexOf("quickstart") !== -1;
    var lines = [];
    if (draw) lines.push("You're entered in the draw for the Final Light Digital Bundle. I'll email the winner after the bazaar.");
    if (body.state === "tagged" && body.pending) {
      lines.push("You're already on the list but haven't confirmed yet - check your inbox for the confirmation email.");
    } else if (body.pending) {
      lines.push(quickstart
        ? "Check your inbox for a confirmation email. The Quick Start follows as soon as you've confirmed."
        : "Check your inbox for a confirmation email to finish signing up.");
    } else if (quickstart) {
      lines.push("The Quick Start is on its way to your inbox.");
    }
    return lines.join(" ") || "You're on the list. Enjoy the rest of the bazaar!";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (typeof form.reportValidity === "function" && !form.reportValidity()) return;

    var tokenField = form.querySelector('[name="cf-turnstile-response"]');
    var token = tokenField ? tokenField.value : "";
    if (captcha && !token) {
      setStatus("Just a moment - still checking you're not a bot. Try again in a second.", true);
      return;
    }

    var interests = checkedInterests();
    submit.disabled = true;
    submit.textContent = "Signing you up…";
    setStatus("");

    fetch(form.action, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "market",
        name: form.elements.namedItem("name").value,
        email: form.elements.namedItem("email").value,
        company: form.elements.namedItem("company").value,
        interests: interests,
        turnstile: token,
      }),
    })
      .then(function (response) {
        return response.json().then(
          function (body) { return { ok: response.ok, status: response.status, body: body }; },
          // Netlify's own 429 (rate limit) isn't JSON.
          function () { return { ok: false, status: response.status, body: {} }; }
        );
      })
      .then(function (result) {
        var body = result.body;
        if (!result.ok || body.error) {
          setStatus(
            body.error ||
              (result.status === 429
                ? "Lots of signups at once! Give it a few seconds and try again."
                : "Something went wrong. Please try again."),
            true
          );
          return;
        }
        if (body.ok === false) {
          setStatus(body.message || "Something went wrong. Please try again.", true);
          return;
        }

        // Conversion: only on a genuine success. `interests` lists what was
        // ticked (e.g. "quickstart,draw"); the boolean-style params make each
        // one easy to count in GA4 reports once registered as dimensions.
        var params = {
          signup_state: body.pending ? "pending" : body.state === "tagged" ? "tagged" : "subscribed",
          interests: interests.join(",") || "none",
          interest_count: interests.length,
        };
        ["draw", "quickstart", "potions"].forEach(function (name) {
          params["interest_" + name] = interests.indexOf(name) !== -1 ? "yes" : "no";
        });
        track("market_signup", params);

        successMessage.textContent = messageFor(body, interests);
        form.hidden = true;
        success.hidden = false;
        success.focus();
      })
      .catch(function () {
        setStatus("Couldn't reach the server - the wifi here can be patchy. Please try again.", true);
      })
      .then(function () {
        submit.disabled = false;
        submit.textContent = submitLabel;
        // Tokens are single-use: get a fresh one for a retry.
        if (captcha && window.turnstile) window.turnstile.reset(captcha);
      });
  });

  // "Tick X in the form below" links: jump to that checkbox and focus it.
  // After a successful signup the form is gone, so go to the thank-you.
  document.querySelectorAll("a[data-flag]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      var box = document.getElementById(link.dataset.flag);
      if (!box) return;
      event.preventDefault();
      if (form.hidden) {
        success.scrollIntoView({ block: "center" });
        return;
      }
      var row = box.closest(".check");
      row.scrollIntoView({ block: "center" });
      box.focus({ preventScroll: true });
      row.classList.add("is-flagged");
      setTimeout(function () { row.classList.remove("is-flagged"); }, 2000);
    });
  });

  // Outbound clicks (StoryForge, Kickstarter, Ravenwood).
  document.querySelectorAll("a[data-outbound]").forEach(function (link) {
    link.addEventListener("click", function () {
      track("market_outbound_click", { destination: link.dataset.outbound });
    });
  });
})();
