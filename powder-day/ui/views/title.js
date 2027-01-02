// Powder Day landing screen: a clean 5-option alpine ski signpost floating over the live 3D mountain.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { sign, arrowKeys } from "../parts/signs.js";
import { birch, mound } from "../parts/things.js";

export function titleView(ctx, { phase }) {
  const { game, content } = ctx, off = [];
  let ready = phase === "title";

  function goGame(action) {
    if (!ready) {
      ctx.say?.("The mountain is still loading. Ready in a moment.");
      return;
    }
    game.act(action);
  }

  // Five focused ways into Powder Day: lift, summit runs, rider studio, outdoor patio, indoor lodge.
  const options = [
    sign({
      id: "chair", name: "Ride the Chairlift", word: content.SIGNS_JA.lift,
      sub: "Up to the three summit runs", sym: "chair",
      tone: "blue", dir: "right", size: "sign--big",
      onclick: () => goGame("ride")
    }),
    sign({
      id: "summit", name: "Summit Runs", word: content.SIGNS_JA.summit,
      sub: "Groomed, Park or Backcountry",
      tone: "white", dir: "left",
      onclick: () => goGame("summit")
    }),
    sign({
      id: "square", name: "Customize Rider",
      sub: "Skis or board, outfits, cape and colours",
      tone: "white", dir: "right",
      onclick: () => goGame("start")
    }),
    sign({
      id: "roam", name: "Free Roam Village",
      sub: "Walk the snow patio, firepit and ski rack",
      tone: "white", dir: "left",
      onclick: () => goGame("roam")
    }),
    sign({
      id: "walk-lodge", name: "Walk into Lodge",
      sub: "Timber lounge, fireplace and locals",
      tone: "white", dir: "right",
      onclick: () => goGame("lodge")
    })
  ];

  const loadPct = h("span.lop-num", null, "0%");
  const loadFill = h("span.title-load-fill");
  const loadPill = h("div.title-load", {
    role: "progressbar",
    "aria-label": "3D mountain loading progress",
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": 0,
    hidden: ready
  },
    h("span.title-load-label", null, "Loading mountain ", loadPct),
    h("span.title-load-track", null, loadFill));

  const head = h("div.post-head.post-head--brand.post-head--title", null,
    h("span.bolt.bolt--t", { "aria-hidden": "true" }),
    h("span.bolt.bolt--b", { "aria-hidden": "true" }),
    h("img", { src: ctx.asset("brand/wordmark.svg"), alt: "Love of Powder", width: 1988, height: 361 }),
    h("span.post-kicker.lop-sign", null, "Powder Day"),
    loadPill);

  const post = h("nav.post.post--title", { "aria-label": "Play Powder Day" },
    birch("title"),
    head,
    h("ul.post-signs", { role: "list" }, options.map((it) => h("li", null, it))),
    mound("title"));

  const backHref = typeof location !== "undefined" && new URLSearchParams(location.search).has("nobar") ? "./?nobar" : "./";
  const backLink = h("a.tab.tab--back", { href: backHref }, symbol("left"), h("span", null, "Love of Powder"));
  const settingsBtn = h("button.tab.tab--settings", {
    type: "button",
    onclick: () => ctx.open("settings")
  }, symbol("dial"), h("span", null, "Settings"));

  const el = h("section.title-signpost", {
    "aria-label": "Play Powder Day",
    "data-arrival": "waiting",
    "data-ready": ready ? "yes" : "no"
  },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "Play Powder Day. Choose where to go."),
    backLink,
    settingsBtn,
    post);

  const syncButtons = () => {
    for (const btn of options) {
      if (ready) btn.removeAttribute("aria-disabled");
      else btn.setAttribute("aria-disabled", "true");
    }
  };
  syncButtons();

  const paintLoad = (p) => {
    const pc = Math.round(Math.max(0, Math.min(1, p || 0)) * 100);
    loadPct.textContent = pc + "%";
    loadPill.setAttribute("aria-valuenow", String(pc));
    if (loadFill.style) loadFill.style.width = pc + "%";
  };

  let fallback;
  const reveal = () => {
    clearTimeout(fallback);
    el.setAttribute("data-arrival", "shown");
  };
  off.push(game.on("reveal", reveal), () => clearTimeout(fallback));

  const setReady = (announce) => {
    if (typeof window === "undefined" || ctx.calm?.()) reveal();
    else if (!game.S) fallback = setTimeout(reveal, 700);
    ready = true;
    paintLoad(1);
    syncButtons();
    el.classList.add("is-ready");
    el.setAttribute("data-ready", "yes");
    loadPill.hidden = true;
    if (announce) ctx.say?.("Powder Day is ready.");
  };

  if (ready) {
    setReady(false);
  } else {
    paintLoad(game.state.loaded || 0);
    off.push(game.on("load", ({ p }) => paintLoad(p)));
  }

  off.push(arrowKeys(el, ".sign"));

  if (typeof addEventListener === "function" && typeof removeEventListener === "function") {
    const onKey = (e) => {
      if (e.key === "Escape" && ready) reveal();
    };
    addEventListener("keydown", onKey);
    off.push(() => removeEventListener("keydown", onKey));
  }

  return {
    el,
    leaves: 260,
    phase(p) { if (p === "title" && !ready) setReady(true); },
    focus: () => el.querySelector("[data-start]")?.focus?.({ preventScroll: true }),
    destroy: () => off.forEach((f) => f())
  };
}
