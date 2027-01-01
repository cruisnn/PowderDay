import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { sign, arrowKeys } from "../parts/signs.js";
import { birch, mound } from "../parts/things.js";

import { firstHeading, closeButton } from "../parts/sheet.js";

export function villageView(ctx) {
  const { game, content } = ctx;
  const rideSigns = [
    sign({ id: "chair", name: "Chairlift", word: content.SIGNS_JA.lift, sub: "Up to the three summit runs", sym: "chair", tone: "blue", dir: "right", size: "sign--big", onclick: () => game.act("ride") }),
    sign({ id: "roam", name: "Free Roam Village", sub: "Walk the patio, firepit and ski rack", tone: "white", dir: "left", onclick: () => game.act("roam") }),
    sign({ id: "walk-lodge", name: "Walk into Lodge", sub: "3D lodge interior, locals and sill", tone: "white", dir: "right", onclick: () => game.act("lodge") }),
    sign({ id: "square", name: "Customize Rider", sub: "Your rider, presets, cape and colours", tone: "white", dir: "left", onclick: () => ctx.open("square") })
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
    mound("village"));

  const el = h("section", { "aria-label": "The village" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "The village"),
    groupedPost,
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  return {
    el, leaves: 260,
    focus: () => el.querySelector("[data-start]").focus({ preventScroll: true }),
    destroy: arrowKeys(el, ".sign")
  };
}

export function gameMenu(ctx, { visit }) {
  const { game } = ctx, { phase, paused } = game.state;
  const run = phase === "run";
  const view = { label: "Game Menu", small: true, el: h("div.hot-menu") };
  const item = (label, onclick, cls = "") => h("button.hot-sign" + cls, { type: "button", onclick }, label);
  const leave = item("Return to Love of Powder", confirmReturn, ".menu-return");
  const actions = [
    h("header", null, firstHeading("h2", "lop-sign", view.label), closeButton(() => view.close())),
    paused && item("Resume", () => game.act("pause", { on: false }), ".backside-resume"),
    run && item("Restart Run", () => game.act("again")),
    item("Switch Run (Summit)", () => phase === "top" ? view.close() : game.act("summit")),
    item("Customize Rider", () => visit("square")),
    item("Settings", () => visit("settings")),
    leave,
    run && h("p.menu-controls", null, ctx.root.dataset.touch === "yes"
      ? "Steer to spin. Tap Tuck or Brake in the air to pitch. Hold longer for more rotation."
      : "Space pops. Tuck with W for speed or wind up with W + A/D. In the air, hold A/D to spin and press W/S again to pitch freely. Q and E butter on the nose and the tail. G grabs. K opens live specials, [ and ] cycle, T arms or cancels.")
  ].filter(Boolean);
  function cancel() {
    view.el.replaceChildren(...actions);
    view.onEscape = null;
    leave.focus();
    return true;
  }
  function confirmReturn() {
    const stay = item("Cancel", cancel);
    view.el.replaceChildren(h("h2", null, "Leave Powder Day and return to the Love of Powder website?"),
      stay, item("Return", () => location.assign("./"), ".menu-return"));
    view.onEscape = cancel;
    stay.focus();
  }
  view.el.append(...actions);
  return view;
}
