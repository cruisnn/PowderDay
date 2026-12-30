// 7.8 The village signpost. Visually grouped into Ride the Mountain vs Love of Powder Site,
// with 1-click access to Rider & Gear and the Love of Powder website sections without refreshing.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { sign, arrowKeys } from "../parts/signs.js";
import { birch, mound } from "../parts/things.js";

function siteQuickNav(ctx) {
  const box = h("nav.site-quick-drawer", { "aria-label": "Love of Powder Website", hidden: true },
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("lodge"); } }, "Films"),
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("shelf"); } }, "Shot-Glass Sill"),
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("story"); } }, "Our Story"),
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("board"); } }, "Snow & Board"),
    h("button.site-quick-btn.site-quick-close", { type: "button", onclick: () => { box.hidden = true; } }, "Close"));
  return box;
}

export function villageView(ctx) {
  const { game, content, save } = ctx, off = [];
  const glassLine = () => {
    const n = content.RESORTS.filter((r) => save.hasGlass(r.id)).length;
    return n ? n + " of " + content.RESORTS.length + " glasses" : "The shot glasses";
  };
  const sill = h("span", null, glassLine());

  const go = (place) => (e) => {
    for (const s of el.querySelectorAll?.(".sign") || []) s.classList?.toggle?.("is-going", s === e.currentTarget);
    if (place === "square") game.act("gear");
    game.act("place", { place });
  };
  const onMountain = ["run", "lift", "top", "gate", "finish"].includes(game.state.phase) || game.state.hike;

  const rideSigns = [
    sign({ id: "chair", name: "Chairlift", word: content.SIGNS_JA.lift, sub: "Up to the three summit runs", sym: "chair", tone: "blue", dir: "right", size: "sign--big", onclick: () => game.act("ride") }),
    sign({ id: "roam", name: "Free Roam Village", sub: "Walk the patio, firepit and ski rack", tone: "white", dir: "left", onclick: () => game.act("roam") }),
    sign({ id: "walk-lodge", name: "Walk into Lodge", sub: "3D lodge interior, locals and sill", tone: "white", dir: "right", onclick: () => game.act("lodge") }),
    sign({ id: "square", name: "Rider & Gear", sub: "Your rider, presets, cape and colours", tone: "white", dir: "left", onclick: go("square") }),
    ...(onMountain ? [
      sign({ id: "summit", name: "Switch Run (Summit 3 Runs)", sub: "Back to the three signs", tone: "blue", dir: "left", onclick: () => game.act("summit") }),
      sign({ id: "again", name: "Restart Run", sub: "Same run, from the top", tone: "white", dir: "right", onclick: () => game.act("again") })
    ] : [])
  ];

  const siteSigns = [
    sign({ id: "lodge", name: "Films", sub: "Filmed by Blaize Kelly", tone: "white", dir: "right", onclick: () => ctx.open("lodge") }),
    sign({ id: "shelf", name: "Window Sill", sub: sill, tone: "white", dir: "left", onclick: () => ctx.open("shelf") }),
    sign({ id: "story", name: "Story", sub: "How Love of Powder started", tone: "white", dir: "right", onclick: () => ctx.open("story") }),
    sign({ id: "day", name: "Day on the mountain", sub: "One backcountry day, start to finish", tone: "white", dir: "left", attrs: { role: "link" }, onclick: () => { location.href = new URL("./day/", location.href).href; } }),
    sign({ id: "board", name: "Noticeboard", sub: "Snow report, trail sign maker and credits", tone: "night", dir: "plate", attrs: { "aria-haspopup": "dialog" }, onclick: () => ctx.open("board") })
  ];

  const head = h("div.post-head.post-head--brand", null,
    h("span.bolt.bolt--t", { "aria-hidden": "true" }), h("span.bolt.bolt--b", { "aria-hidden": "true" }),
    h("img", { src: ctx.asset("brand/wordmark.svg"), alt: "Love of Powder", width: 1988, height: 361 }));

  const groupedPost = h("nav.post.post--grouped", { "aria-label": "Around the village" },
    birch("village"),
    head,
    h("section.post-group", { "aria-label": "Ride the Mountain" },
      h("h2.post-group-label.lop-sign", null, "Ride the Mountain"),
      h("ul.post-signs", { role: "list" }, rideSigns.map((it) => h("li", null, it)))),
    h("section.post-group", { "aria-label": "Love of Powder Site" },
      h("h2.post-group-label.lop-sign", null, "Love of Powder Site"),
      h("ul.post-signs", { role: "list" }, siteSigns.map((it) => h("li", null, it)))),
    mound("village"));

  const siteBox = siteQuickNav(ctx);
  const siteBtn = h("button.tab.tab--site", {
    type: "button",
    "aria-expanded": "false",
    onclick: () => {
      siteBox.hidden = !siteBox.hidden;
      siteBtn.setAttribute("aria-expanded", String(!siteBox.hidden));
    }
  }, "Love of Powder Site");

  const el = h("section", { "aria-label": "The village" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "The village"),
    groupedPost,
    h("div.corner", null,
      siteBtn,
      h("button.tab", { type: "button", onclick: () => ctx.open("square", { swap: true }) }, "Rider & Gear"),
      h("button.tab", { type: "button", onclick: () => game.act("lodge") }, "Walk into Lodge")),
    siteBox,
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  off.push(arrowKeys(el, ".sign"));
  off.push(save.on((d, what) => { if (what === "glasses" || what === "reset") sill.textContent = glassLine(); }));
  return {
    el, leaves: 260,
    arrived: () => { for (const s of el.querySelectorAll?.(".is-going") || []) s.classList.remove("is-going"); },
    focus: () => el.querySelector?.("[data-start]")?.focus?.({ preventScroll: true }),
    destroy: () => off.forEach((f) => f())
  };
}

export function signpostMenu(ctx) {
  const { game, content, save } = ctx;
  const onMountain = ["run", "lift", "top", "gate", "finish"].includes(game.state.phase) || game.state.hike;
  const toVillage = () => {
    if (game.state.phase === "patio" || game.state.phase === "lodge") game.act("village");
    else if (game.state.phase !== "base") game.act("home");
  };
  const item = (label, fn) => h("button.hot-sign", { type: "button", onclick: fn }, label);
  const glassLine = () => {
    const n = content.RESORTS.filter((r) => save.hasGlass(r.id)).length;
    return n ? n + " of " + content.RESORTS.length + " glasses" : "The shot glasses";
  };
  return h("div.hot-menu", { role: "dialog", "aria-label": "Village Signpost" },
    h("h2.lop-sign", null, "Village Signpost"),
    h("p.hot-group-label", null, "Ride the Mountain"),
    item("Chairlift", () => { toVillage(); game.act("ride"); }),
    item("Free Roam Village", () => { ctx.close("signpost"); game.act("roam"); }),
    item("Walk into Lodge", () => { toVillage(); game.act("lodge"); }),
    item("Rider & Gear", () => { ctx.close("signpost"); ctx.open("square", { swap: true }); }),
    onMountain ? item("Switch Run (Summit 3 Runs)", () => game.act("summit")) : null,
    onMountain && game.state.run ? item("Restart Run", () => game.act("again")) : null,
    h("p.hot-group-label", null, "Love of Powder Site"),
    item("Films", () => { ctx.close("signpost"); ctx.open("lodge"); }),
    item("Window Sill (" + glassLine() + ")", () => { ctx.close("signpost"); ctx.open("shelf"); }),
    item("Story", () => { ctx.close("signpost"); ctx.open("story"); }),
    item("Day on the Mountain", () => { location.href = new URL("./day/", location.href).href; }),
    item("Noticeboard", () => { ctx.close("signpost"); ctx.open("board"); }),
    item("Close", () => ctx.close("signpost")));
}
