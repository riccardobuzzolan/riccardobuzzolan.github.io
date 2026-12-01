(() => {
  "use strict";
  const site =
    document.querySelector("script[data-privacy-site]")?.dataset.privacySite ||
    "website";
  const KEY = "richi-privacy-" + site + "-v1";
  const AGE = 185 * 24 * 60 * 60 * 1000;
  const banner = document.getElementById("sitePrivacyBanner");
  const choices = document.getElementById("sitePrivacyOptions");
  const input = document.getElementById("sitePrivacyExternal");
  const customize = document.getElementById("sitePrivacyCustomize");
  const save = document.getElementById("sitePrivacySave");
  const accept = document.getElementById("sitePrivacyAccept");
  const reject = document.getElementById("sitePrivacyReject");
  const close = document.getElementById("sitePrivacyClose");
  if (!banner) return;

  let choice = null;
  let chosenAt = 0;
  let expiryTimer;
  let sessionOnly = false;
  let lastStored = null;

  function isCurrent(at) {
    return Number.isFinite(at) && at <= Date.now() && Date.now() - at < AGE;
  }

  function readChoice(force = false) {
    let raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      if (sessionOnly && !force && isCurrent(chosenAt)) return;
      choice = null;
      chosenAt = 0;
      sessionOnly = false;
      return;
    }
    if (sessionOnly && !force && raw === lastStored && isCurrent(chosenAt))
      return;
    lastStored = raw;
    sessionOnly = false;
    choice = null;
    chosenAt = 0;
    try {
      const saved = JSON.parse(raw || "null");
      if (
        saved &&
        typeof saved.external === "boolean" &&
        isCurrent(saved.at) &&
        (!saved.external || saved.version === 2)
      ) {
        choice = saved.external;
        chosenAt = saved.at;
        return;
      }
    } catch {
      /* Invalid choice: fail closed. */
    }
    if (raw !== null) {
      try {
        if (localStorage.getItem(KEY) === raw) localStorage.removeItem(KEY);
        lastStored = null;
      } catch {
        /* Invalid choice stays inactive if storage cannot be cleared. */
      }
    }
  }
  readChoice();

  function open(focus = true) {
    banner.hidden = false;
    if (input) input.checked = choice === true;
    if (choices) choices.hidden = true;
    if (save) save.hidden = true;
    if (accept) accept.hidden = false;
    customize?.setAttribute("aria-expanded", "false");
    if (focus) reject?.focus();
  }
  function showPlaceholder(frame) {
    const existing = frame.nextElementSibling;
    if (existing?.classList.contains("privacy-placeholder")) return existing;
    const content = document.createElement("div");
    content.className = "privacy-placeholder";
    const heading = document.createElement("strong");
    heading.textContent = "Anteprima esterna";
    const description = document.createElement("span");
    description.textContent =
      "Per mostrare questo contenuto serve il consenso.";
    const action = document.createElement("button");
    action.type = "button";
    action.textContent = "Preferenze privacy";
    action.addEventListener("click", open);
    content.append(heading, description, action);
    frame.insertAdjacentElement("afterend", content);
    return content;
  }
  function apply() {
    const allowed = choice === true;
    document.documentElement.dataset.externalConsent = allowed
      ? "granted"
      : "denied";
    document.querySelectorAll("iframe[data-privacy-src]").forEach((frame) => {
      const placeholder = showPlaceholder(frame);
      if (allowed) {
        if (!frame.hasAttribute("src"))
          frame.setAttribute("src", frame.dataset.privacySrc);
      } else frame.removeAttribute("src");
      frame.style.display = allowed ? "" : "none";
      placeholder.hidden = allowed;
    });
    document.querySelectorAll("video[data-privacy-src]").forEach((video) => {
      if (allowed && !video.hasAttribute("src")) {
        video.src = video.dataset.privacySrc;
        video.load();
      } else if (!allowed && video.hasAttribute("src")) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      video.style.visibility = allowed ? "" : "hidden";
    });
    document.querySelectorAll("img[data-privacy-src]").forEach((image) => {
      if (allowed && !image.hasAttribute("src"))
        image.setAttribute("src", image.dataset.privacySrc);
      else if (!allowed) image.removeAttribute("src");
    });
    document.dispatchEvent(
      new CustomEvent("siteprivacy:changed", { detail: { external: allowed } }),
    );
  }
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    if (choice !== null) {
      expiryTimer = setTimeout(
        refreshChoice,
        Math.max(0, Math.min(2147483647, chosenAt + AGE - Date.now())),
      );
    }
  }
  function refreshChoice(force = false) {
    const previous = choice;
    readChoice(force);
    if (previous !== choice) {
      apply();
      if (choice === null) open(false);
      else banner.hidden = true;
    }
    scheduleExpiry();
  }
  window.addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) refreshChoice(true);
  });
  window.addEventListener("pageshow", () => refreshChoice());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshChoice();
  });
  function choose(allow) {
    choice = allow;
    chosenAt = Date.now();
    const raw = JSON.stringify({ external: allow, at: chosenAt, version: 2 });
    try {
      lastStored = localStorage.getItem(KEY);
    } catch {
      /* The session can still use a new choice. */
    }
    try {
      localStorage.setItem(KEY, raw);
      lastStored = raw;
      sessionOnly = false;
    } catch {
      sessionOnly = true;
      if (!allow) {
        try {
          localStorage.removeItem(KEY);
          lastStored = null;
        } catch {
          /* Storage is unavailable; the current page stays denied. */
        }
      }
    }
    apply();
    banner.hidden = true;
    scheduleExpiry();
  }
  accept?.addEventListener("click", () => choose(true));
  reject?.addEventListener("click", () => choose(false));
  close?.addEventListener("click", () => choose(false));
  save?.addEventListener("click", () => choose(!!input?.checked));
  customize?.addEventListener("click", () => {
    if (!choices) return;
    choices.hidden = !choices.hidden;
    save.hidden = choices.hidden;
    accept.hidden = !choices.hidden;
    customize.setAttribute("aria-expanded", String(!choices.hidden));
  });
  document
    .querySelectorAll("[data-privacy-open]")
    .forEach((button) => button.addEventListener("click", open));
  apply();
  if (choice === null) open(false);
  scheduleExpiry();
})();
