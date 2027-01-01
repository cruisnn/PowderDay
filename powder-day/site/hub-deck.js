// One-screen 3D interactive portal deck mounted inside the Mount Yotei landing hub.
// Lets visitors spin, drag, or click straight into every destination without scrolling down a long page.

const PORTALS = [
  {
    id: "community",
    kicker: "85.7% Replies · Real Connections",
    badge: "Town Square",
    title: "The Lodge Board",
    summary: "Move beyond YouTube comment boxes. Swap snow reports, read Marlene's Founder Notes, and link up with skiers worldwide.",
    proof: "\"Still around Niseko this week? Would love to link up for a ski.\"",
    cta: "Enter Town Square",
    action: "panel",
    target: "community",
    image: "site/birches-snow.jpg",
    tone: "bluebird"
  },
  {
    id: "roots",
    kicker: "Since 2018 · 21K+ Followers · 2,750+ Posts",
    badge: "551K Viral Reel",
    title: "Proven Community Roots",
    summary: "Eight years of viral powder clips (551K, 37.3K, 25.7K reels), Ski Asia and SKI Magazine mentions, crediting every skier.",
    proof: "We are not starting from zero. Explore our real viral moments.",
    cta: "Explore Viral Proof",
    action: "panel",
    target: "roots",
    image: "site/utsuroi-snow.jpg",
    tone: "night"
  },
  {
    id: "films",
    kicker: "34.8K Storm Laps · UTSUROI 25K+",
    badge: "8 Hokkaido Films",
    title: "Screening Room",
    summary: "Watch Blaize Kelly's full 55-minute Hokkaido feature film, Rusutsu tree runs, and storm episodes right here.",
    proof: "25,000+ views & 81+ comments on UTSUROI - A Hokkaido Winter.",
    cta: "Open Films Theater",
    action: "panel",
    target: "lodge",
    image: "https://i.ytimg.com/vi/2_Iuedf7pn8/hqdefault.jpg",
    tone: "slate"
  },
  {
    id: "trophies",
    kicker: "29 Classic Resorts + Custom Mountains",
    badge: "Story Card PNGs",
    title: "Trophies & Story Cards",
    summary: "Stamp your shot-glass shelf, add your own home hill, save personal trip stories, and download a 1080x1920 @loveofpowder card.",
    proof: "Family shot-glass tradition turned into shareable community cards.",
    cta: "Open Trophies",
    action: "panel",
    target: "shelf",
    image: "site/hollow-snow.jpg",
    tone: "frost"
  },
  {
    id: "merch",
    kicker: "Community First · Preview Only",
    badge: "Earned Gear",
    title: "Community Merch",
    summary: "Clean white mountain tees carrying Mum's original black peaks mark. Gear you feel proud to wear in a summit photo.",
    proof: "Nothing is for sale yet - genuine community gear comes after real value.",
    cta: "Preview Merch",
    action: "panel",
    target: "merch",
    image: "site/utsuroi.jpg",
    tone: "snow"
  },
  {
    id: "powderday",
    kicker: "Interactive 3D Hokkaido Mountain",
    badge: "Playable 3D",
    title: "Powder Day",
    summary: "Ride the chairlift, ski groomed runs or off-piste birch glades, hit the slopestyle park, and earn Avalanche Training stamps.",
    proof: "Built right into Love of Powder. Play free in your browser.",
    cta: "Play Powder Day",
    action: "play",
    target: "play.html",
    image: "site/birches.jpg",
    tone: "cyan"
  }
];

const FALLBACK_IMG = "site/utsuroi-snow.jpg";

function el(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = String(v);
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? "" : String(v));
    }
  }
  for (const kid of kids.flat()) {
    if (kid === undefined || kid === null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

function wrap(index, len) {
  return ((index % len) + len) % len;
}

function offsetOf(i, active, len) {
  let d = i - active;
  if (d > len / 2) d -= len;
  if (d < -len / 2) d += len;
  return d;
}

export function mountHubDeck(host, { onOpenPanel, onPlay } = {}) {
  if (!host) return { destroy() {}, setIndex() {}, getIndex: () => 0 };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let active = 0;
  let dragging = false;
  let startX = 0;
  let dragDx = 0;
  let swiped = false;

  const deck = el("div", {
    class: "hub-deck",
    role: "region",
    "aria-label": "Interactive 3D portal cards",
    tabindex: "0"
  });

  const live = el("p", { class: "hub-sr", "aria-live": "polite" });

  function launch(portal) {
    if (portal.action === "play") {
      if (typeof onPlay === "function") onPlay();
      else location.assign(portal.target);
      return;
    }
    if (typeof onOpenPanel === "function") onOpenPanel(portal.target);
  }

  const cards = PORTALS.map((portal, i) => {
    const img = el("img", {
      alt: "",
      loading: i === 0 ? "eager" : "lazy",
      decoding: "async",
      referrerpolicy: "no-referrer",
      draggable: "false"
    });
    img.addEventListener("error", () => {
      if (!img.src.endsWith(FALLBACK_IMG)) img.src = FALLBACK_IMG;
    });
    img.src = portal.image;

    const btn = el("button", {
      class: "hub-card-cta",
      type: "button",
      text: portal.cta,
      onClick: (e) => {
        e.stopPropagation();
        launch(portal);
      }
    });

    const card = el("article", {
      class: "hub-card",
      "data-portal": portal.id,
      "data-tone": portal.tone
    },
      el("div", { class: "hub-card-media" },
        img,
        el("span", { class: "hub-card-badge", text: portal.badge })
      ),
      el("div", { class: "hub-card-body" },
        el("p", { class: "hub-card-kicker", text: portal.kicker }),
        el("h2", { class: "hub-card-title", text: portal.title }),
        el("p", { class: "hub-card-summary", text: portal.summary }),
        el("p", { class: "hub-card-proof", text: portal.proof }),
        el("div", { class: "hub-card-foot" }, btn)
      )
    );

    card.addEventListener("click", () => {
      if (swiped) return;
      if (i !== active) {
        setIndex(i, true);
      }
    });
    deck.append(card);
    return card;
  });

  const dock = el("nav", { class: "hub-dock", "aria-label": "Jump to portal" });
  const dockBtns = PORTALS.map((portal, i) => el("button", {
    class: "hub-dock-btn",
    type: "button",
    "data-portal-tab": portal.id,
    text: portal.badge,
    onClick: () => setIndex(i, true)
  }));
  dock.append(...dockBtns);

  const prevBtn = el("button", {
    class: "hub-arrow hub-arrow--prev",
    type: "button",
    "aria-label": "Previous 3D portal",
    text: "Prev",
    onClick: () => setIndex(active - 1, true)
  });
  const nextBtn = el("button", {
    class: "hub-arrow hub-arrow--next",
    type: "button",
    "aria-label": "Next 3D portal",
    text: "Next",
    onClick: () => setIndex(active + 1, true)
  });

  const controls = el("div", { class: "hub-deck-bar" }, prevBtn, dock, nextBtn);

  function paint() {
    const calm = motion.matches;
    host.classList.toggle("is-calm", calm);
    cards.forEach((card, i) => {
      const off = offsetOf(i, active, cards.length);
      const abs = Math.abs(off);
      const front = off === 0;
      const visible = abs <= 2;
      card.style.setProperty("--ox", String(off));
      card.style.setProperty("--abs", String(abs));
      card.style.zIndex = String(10 - abs);
      card.classList.toggle("is-front", front);
      card.classList.toggle("is-far", !visible);
      card.setAttribute("aria-hidden", String(!front));
      const cta = card.querySelector(".hub-card-cta");
      if (cta) cta.tabIndex = front ? 0 : -1;
    });
    dockBtns.forEach((b, i) => {
      b.classList.toggle("is-active", i === active);
      b.setAttribute("aria-pressed", String(i === active));
    });
  }

  function setIndex(next, announce = false) {
    active = wrap(next, cards.length);
    paint();
    if (announce) {
      const p = PORTALS[active];
      live.textContent = p.title + ": " + p.kicker;
    }
  }

  // Pointer drag / swipe support on the 3D deck
  deck.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    swiped = false;
    startX = e.clientX;
    dragDx = 0;
    deck.classList.add("is-dragging");
  });
  deck.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    dragDx = e.clientX - startX;
    if (Math.abs(dragDx) > 10) swiped = true;
    deck.style.setProperty("--drag", Math.max(-90, Math.min(90, dragDx)) + "px");
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    deck.classList.remove("is-dragging");
    deck.style.setProperty("--drag", "0px");
    if (dragDx <= -42) setIndex(active + 1, true);
    else if (dragDx >= 42) setIndex(active - 1, true);
    setTimeout(() => { swiped = false; }, 0);
  }
  deck.addEventListener("pointerup", endDrag);
  deck.addEventListener("pointercancel", endDrag);
  deck.addEventListener("pointerleave", endDrag);

  deck.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setIndex(active + 1, true); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setIndex(active - 1, true); }
  });

  motion.addEventListener("change", paint);
  host.replaceChildren(live, deck, controls);
  paint();

  return {
    setIndex,
    getIndex: () => active,
    destroy() {
      motion.removeEventListener("change", paint);
      host.replaceChildren();
    }
  };
}
