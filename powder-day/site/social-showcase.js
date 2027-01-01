// Love of Powder community showcase: kinetic card deck plus creator roster.
// Mounts into a host container. Content comes from shared/content.js.

const FALLBACK_IMAGE = new URL("./utsuroi-snow.jpg", import.meta.url).href;
const STYLE_HREF = new URL("./social-showcase.css", import.meta.url).href;
const AUTO_MS = 5500;
const RESUME_MS = 8000;
const SWIPE_PX = 42;
const CHANNEL_KEYS = ["instagram", "facebook", "threads", "youtube"];

function el(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (key === "dataset") Object.assign(node.dataset, value);
      else node.setAttribute(key, value === true ? "" : String(value));
    }
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

function wrapIndex(index, length) {
  if (!length) return 0;
  return ((index % length) + length) % length;
}

function circularOffset(i, index, length) {
  let delta = i - index;
  if (delta > length / 2) delta -= length;
  if (delta < -length / 2) delta += length;
  return delta;
}

function ensureStyles() {
  if (document.querySelector("link[data-social-showcase]")) return;
  const link = el("link", {
    rel: "stylesheet",
    href: STYLE_HREF,
    "data-social-showcase": "1"
  });
  document.head.append(link);
}

function bindImage(img, src) {
  img.referrerPolicy = "no-referrer";
  img.decoding = "async";
  img.alt = "";
  img.draggable = false;
  img.addEventListener("error", () => {
    if (img.src !== FALLBACK_IMAGE) img.src = FALLBACK_IMAGE;
  });
  img.src = src || FALLBACK_IMAGE;
}

function runAction(item, hooks) {
  if (!item) return;
  if (item.actionType === "film") hooks.onOpenFilm?.(item.filmIndex);
  else if (item.actionType === "panel") hooks.onOpenPanel?.(item.panel);
  else if (item.actionType === "scroll") hooks.onScrollTo?.(item.target);
}

function channelLabel(item) {
  if (!item) return "";
  if (item.label === "Instagram") return "Instagram " + item.handle;
  if (item.label === "YouTube") return "YouTube " + item.handle;
  return item.label;
}

export function mountSocialShowcase(container, options = {}) {
  const host = typeof container === "string" ? document.querySelector(container) : container;
  const noop = { destroy() {}, setIndex() {}, getIndex() { return 0; } };
  if (!host) return noop;

  const content = options.content || {};
  const highlights = Array.isArray(content.COMMUNITY_HIGHLIGHTS) ? content.COMMUNITY_HIGHLIGHTS : [];
  const creators = Array.isArray(content.CREATOR_SPOTLIGHTS) ? content.CREATOR_SPOTLIGHTS : [];
  const links = content.LINKS || {};
  const creditLine = content.CREDIT?.headline || "The skier gets the credit. Always.";
  const hooks = {
    onOpenFilm: options.onOpenFilm,
    onOpenPanel: options.onOpenPanel,
    onScrollTo: options.onScrollTo
  };

  ensureStyles();

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0;
  let autoTimer = 0;
  let resumeTimer = 0;
  let hovering = false;
  let focused = false;
  let dragging = false;
  let captured = false;
  let dragPointer = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragDx = 0;
  let swiped = false;
  let destroyed = false;

  const live = el("p", { class: "ss-live", "aria-live": "polite" });
  const pills = el("nav", { class: "ss-pills", "aria-label": "Official channels" });
  for (const key of CHANNEL_KEYS) {
    const item = links[key];
    if (!item?.url) continue;
    pills.append(el("a", {
      class: "ss-pill",
      href: item.url,
      target: "_blank",
      rel: "noopener noreferrer"
    }, channelLabel(item)));
  }

  const headingId = "ss-live-title";
  const head = el("header", { class: "ss-head" },
    el("div", { class: "ss-head-copy" },
      el("p", { class: "ss-kicker", text: "Global Powder Culture" }),
      el("h2", { id: headingId, class: "ss-title", text: "Live From the Community" }),
      el("p", {
        class: "ss-lead",
        text: "Love of Powder is the community platform where riders and filmmakers earn the spotlight. Blaize Kelly is featured as original filmmaker. Every skier and filmer is named."
      })
    ),
    pills
  );

  const deck = el("div", {
    class: "kinetic-deck",
    tabindex: "0",
    role: "region",
    "aria-roledescription": "carousel",
    "aria-label": "Community highlights"
  });
  const cards = highlights.map((item, i) => {
    const img = el("img", { loading: i === 0 ? "eager" : "lazy" });
    bindImage(img, item.image);
    const cta = el("button", {
      class: "ss-cta",
      type: "button",
      text: item.actionLabel || "Open"
    });
    cta.addEventListener("click", event => {
      event.stopPropagation();
      if (swiped) return;
      if (i !== index) {
        goTo(i, true);
        return;
      }
      runAction(item, hooks);
    });
    const card = el("article", {
      class: "kinetic-card",
      dataset: { tone: item.tone || "frost", index: String(i) }
    },
      el("div", { class: "kinetic-art" }, img),
      el("div", { class: "kinetic-body" },
        el("div", { class: "kinetic-pills" },
          item.kind ? el("span", { class: "ss-kind", text: item.kind }) : null,
          item.badge ? el("span", { class: "ss-badge", text: item.badge }) : null
        ),
        el("h3", { class: "kinetic-name", text: item.title || "" }),
        el("p", { class: "kinetic-sub", text: item.subtitle || "" }),
        el("div", { class: "kinetic-meta" },
          item.location ? el("span", { class: "ss-chip", text: item.location }) : null,
          item.channel ? el("span", { class: "ss-chip ss-chip-channel", text: item.channel }) : null
        ),
        item.credit ? el("p", { class: "ss-credit", text: item.credit }) : null,
        cta
      )
    );
    deck.append(card);
    return card;
  });

  const prevBtn = el("button", { class: "ss-nav ss-prev", type: "button", "aria-label": "Previous highlight", text: "Prev" });
  const nextBtn = el("button", { class: "ss-nav ss-next", type: "button", "aria-label": "Next highlight", text: "Next" });
  const dots = el("div", { class: "ss-dots", role: "tablist", "aria-label": "Highlight slides" });
  const dotButtons = highlights.map((item, i) => {
    const dot = el("button", {
      class: "ss-dot",
      type: "button",
      role: "tab",
      "aria-label": "Show highlight " + (i + 1) + " of " + highlights.length + ": " + (item.title || "Untitled")
    });
    dot.addEventListener("click", () => goTo(i, true));
    dots.append(dot);
    return dot;
  });
  prevBtn.addEventListener("click", () => goTo(index - 1, true));
  nextBtn.addEventListener("click", () => goTo(index + 1, true));

  const stage = el("div", { class: "kinetic-stage" },
    deck,
    el("div", { class: "ss-controls" }, prevBtn, dots, nextBtn)
  );

  const roster = el("div", { class: "creator-roster" });
  const rosterGrid = el("div", { class: "creator-grid" });
  creators.forEach((spot, i) => {
    const stills = ["./utsuroi-snow.jpg", "./birches-snow.jpg", "./hollow-snow.jpg"];
    const img = el("img", { loading: "lazy" });
    bindImage(img, new URL(stills[i % stills.length], import.meta.url).href);
    const cta = el("button", {
      class: "ss-cta",
      type: "button",
      text: spot.actionLabel || "Open"
    });
    cta.addEventListener("click", () => runAction(spot, hooks));
    rosterGrid.append(el("article", { class: "creator-card" + (i === 2 ? " creator-card-open" : "") },
      el("div", { class: "creator-art" }, img),
      el("div", { class: "creator-body" },
        el("p", { class: "ss-kind", text: spot.role || "" }),
        el("h3", { class: "creator-name", text: spot.name || "" }),
        el("p", { class: "creator-where", text: spot.where || "" }),
        el("p", { class: "creator-note", text: spot.note || "" }),
        cta
      )
    ));
  });
  roster.append(
    el("div", { class: "creator-head" },
      el("p", { class: "ss-kicker", text: "Creator Showcase" }),
      el("h3", { class: "creator-title", text: "Featured Creators" }),
      el("p", {
        class: "ss-lead",
        text: "Blaize Kelly is the featured original filmmaker. Marlene Kelly founded and curates the community. The next spotlight is open to riders and filmmakers who share with credit."
      })
    ),
    rosterGrid,
    el("p", { class: "ss-credit-bar", text: creditLine })
  );

  const root = el("section", {
    class: "social-showcase",
    "aria-labelledby": headingId
  }, head, live, stage, roster);

  host.replaceChildren(root);

  function reduced() {
    return motion.matches;
  }

  function canAuto() {
    return !destroyed && !reduced() && !hovering && !focused && !dragging && highlights.length > 1;
  }

  function clearAuto() {
    clearTimeout(autoTimer);
    autoTimer = 0;
  }

  function armAuto() {
    clearAuto();
    if (!canAuto()) return;
    autoTimer = setTimeout(() => {
      goTo(index + 1, false);
    }, AUTO_MS);
  }

  function pauseForUser() {
    clearAuto();
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      resumeTimer = 0;
      armAuto();
    }, RESUME_MS);
  }

  function paint() {
    const n = highlights.length;
    cards.forEach((card, i) => {
      const offset = n ? circularOffset(i, index, n) : 0;
      const abs = Math.abs(offset);
      const front = offset === 0;
      card.classList.toggle("is-front", front);
      card.classList.toggle("is-near", abs === 1);
      card.classList.toggle("is-far", abs > 1);
      card.style.setProperty("--ox", String(offset));
      card.style.setProperty("--abs", String(Math.min(abs, 3)));
      card.style.zIndex = String(20 - abs);
      card.setAttribute("aria-hidden", front ? "false" : "true");
      const cta = card.querySelector(".ss-cta");
      if (cta) cta.tabIndex = front ? 0 : -1;
    });
    dotButtons.forEach((dot, i) => {
      const on = i === index;
      dot.classList.toggle("is-on", on);
      dot.setAttribute("aria-current", on ? "true" : "false");
      dot.setAttribute("aria-selected", on ? "true" : "false");
      dot.tabIndex = on ? 0 : -1;
    });
    const current = highlights[index];
    live.textContent = current ? current.title : "";
    deck.setAttribute("aria-label", current
      ? "Community highlights, showing " + current.title
      : "Community highlights");
  }

  function goTo(next, fromUser) {
    if (!highlights.length) return;
    index = wrapIndex(next, highlights.length);
    paint();
    if (fromUser) pauseForUser();
    else armAuto();
  }

  function cardFromPoint(x, y) {
    const stack = document.elementsFromPoint(x, y);
    for (const node of stack) {
      const card = node.closest?.(".kinetic-card");
      if (card && deck.contains(card)) return card;
    }
    return null;
  }

  function onDeckClick(event) {
    if (swiped) return;
    if (event.target.closest("button, a")) return;
    const card = cardFromPoint(event.clientX, event.clientY);
    if (!card) return;
    const i = Number(card.dataset.index);
    if (i !== index) goTo(i, true);
  }

  function onKey(event) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(index - 1, true);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(index + 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(highlights.length - 1, true);
    }
  }

  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target.closest("button, a, input, textarea, select")) return;
    dragging = true;
    captured = false;
    dragPointer = event.pointerId;
    swiped = false;
    dragDx = 0;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    clearAuto();
  }

  function onPointerMove(event) {
    if (!dragging || event.pointerId !== dragPointer) return;
    dragDx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    if (Math.abs(dragDx) > 8 && Math.abs(dragDx) > Math.abs(dy)) {
      if (!captured) {
        captured = true;
        deck.classList.add("is-dragging");
        try { deck.setPointerCapture(event.pointerId); } catch (e) { /* capture is optional */ }
      }
      deck.style.setProperty("--drag", dragDx + "px");
    }
  }

  function endDrag(event) {
    if (!dragging || (dragPointer != null && event.pointerId !== dragPointer)) return;
    dragging = false;
    captured = false;
    dragPointer = null;
    deck.classList.remove("is-dragging");
    deck.style.setProperty("--drag", "0px");
    const dy = event.clientY - dragStartY;
    if (Math.abs(dragDx) >= SWIPE_PX && Math.abs(dragDx) > Math.abs(dy)) {
      swiped = true;
      goTo(index + (dragDx < 0 ? 1 : -1), true);
      setTimeout(() => { swiped = false; }, 0);
    } else {
      pauseForUser();
    }
    dragDx = 0;
  }

  function onEnter() {
    hovering = true;
    clearAuto();
  }
  function onLeave() {
    hovering = false;
    armAuto();
  }
  function onFocusIn() {
    focused = true;
    clearAuto();
  }
  function onFocusOut(event) {
    if (root.contains(event.relatedTarget)) return;
    focused = false;
    armAuto();
  }
  function onMotionChange() {
    root.classList.toggle("is-calm", reduced());
    if (reduced()) clearAuto();
    else armAuto();
  }

  deck.addEventListener("keydown", onKey);
  deck.addEventListener("click", onDeckClick);
  deck.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  root.addEventListener("pointerenter", onEnter);
  root.addEventListener("pointerleave", onLeave);
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("focusout", onFocusOut);
  motion.addEventListener("change", onMotionChange);

  root.classList.toggle("is-calm", reduced());
  paint();
  armAuto();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearAuto();
      clearTimeout(resumeTimer);
      deck.removeEventListener("keydown", onKey);
      deck.removeEventListener("click", onDeckClick);
      deck.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      motion.removeEventListener("change", onMotionChange);
      host.replaceChildren();
    },
    setIndex(next) {
      goTo(next, true);
    },
    getIndex() {
      return index;
    }
  };
}
