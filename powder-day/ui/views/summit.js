// 7.6 The top of the mountain. Rich 3-Run Spec Cards + classic enamel signs,
// 1-click Customize Gear access, and a Back-to-Website switcher without refreshing.
import { h, ja, num, clock } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { stampSlots } from "../parts/things.js";
import { sign, post, arrowKeys } from "../parts/signs.js";
import { GOALS, medal } from "../../js/style.js";

const RUN_SPECS = {
  groomed: {
    badge: "Bluebird Alpine",
    summary: "Tiered alpine faces & 20m cat tracks, sweeping carving bowls and natural side hits."
  },
  park: {
    badge: "Slopestyle Park",
    summary: "2 intertwined tracks, 10+ street/park features & Giant Hip-Spine judged out of 100."
  },
  gate: {
    badge: "Backcountry Gate",
    summary: "Sketchy cliffs, rock drops & deep backcountry powder beyond the birch rope."
  }
};

function siteQuickNav(ctx) {
  const box = h("nav.site-quick-drawer", { "aria-label": "Love of Powder Website", hidden: true },
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("lodge"); } }, "Films"),
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("shelf"); } }, "Shot-Glass Sill"),
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("story"); } }, "Our Story"),
    h("button.site-quick-btn", { type: "button", onclick: () => { box.hidden = true; ctx.open("board"); } }, "Snow & Board"),
    h("button.site-quick-btn.site-quick-close", { type: "button", onclick: () => { box.hidden = true; } }, "Close"));
  return box;
}

export function summitView(ctx, { from }) {
  const { game, content, safety, save } = ctx, s = game.state, R = runs(content), n = save.stampCount();
  const gate = ["locked", "open", "closed"].includes(s.gate) ? s.gate : "locked";
  const pick = (run) => () => game.act("choose", { run });
  const best = (id) => {
    const r = save.data.runs[id];
    if (r && r.score > 0) {
      return ["", "Bronze · ", "Silver · ", "Gold · "][medal(id, r.score)] +
        "Best " + (id === "park" ? r.score.toFixed(1) : num(r.score)) +
        (r.best ? " · " + clock(r.best) : "");
    }
    if (r && r.count) return r.count + (r.count === 1 ? " run" : " runs") + (r.best ? " · Best " + clock(r.best) : "");
    return id === "park" ? "No score yet" : id === "gate" ? (gate === "locked" ? "Locked" : gate === "closed" ? "Closed" : "Open now") : "No time yet";
  };

  // Upgraded scannable 3-Run Spec Cards
  const specCards = h("section.summit-specs", { "aria-label": "Compare the three runs" },
    h("div.summit-specs-head", null,
      h("h2.lop-sign", null, "Choose Your Line"),
      h("button.lop-btn.lop-btn--quiet.summit-gear-btn", { type: "button", onclick: () => ctx.open("square", { swap: true }) }, "Customize Gear")),
    h("div.summit-spec-grid", null,
      ["groomed", "park", "gate"].map((id) => {
        const disabled = id === "gate" && gate === "closed";
        const cta = id === "gate"
          ? (gate === "locked" ? "Enter Training Hut" : gate === "open" ? "Drop Off-Piste" : "Gate Closed")
          : ("Drop " + R[id].name);
        return h("article.summit-spec-card", { "data-run": id, class: "is-" + (id === "gate" ? gate : "open") },
          h("div.summit-spec-top", null,
            symbol(R[id].sym),
            h("span.summit-spec-badge", null, RUN_SPECS[id].badge)),
          h("h3.lop-sign", null, id === "park" ? "Parkstyle" : R[id].name),
          h("p.summit-spec-desc", null, RUN_SPECS[id].summary),
          h("p.summit-spec-best.lop-num", null, best(id)),
          h("button.lop-btn.summit-spec-btn", {
            type: "button",
            disabled,
            onclick: () => {
              if (id === "gate") {
                if (gate === "locked") game.act("gate");
                else if (gate === "open") game.act("choose", { run: "gate" });
                else ctx.say?.(safety.HONEST.closed);
              } else {
                game.act("choose", { run: id });
              }
            }
          }, cta));
      })));

  // What to try next on each run: the first two goals not done yet.
  const board = h("aside.goals", { "aria-label": "Goals" },
    h("h2.lop-sign", null, "Goals", h("span.lop-num", null, save.goalCount() + " of " + GOALS.length)),
    ["groomed", "park", ...(gate === "locked" ? [] : ["gate"])].map((id) => {
      const mine = GOALS.filter((g) => g.run === id), todo = mine.filter((g) => !save.data.goals[g.id]);
      return h("section", null, h("h3", null, R[id].name, h("span.lop-num", null, mine.length - todo.length + "/" + mine.length)), todo.length ? h("ul", null, todo.slice(0, 2).map((g) => h("li", null, g.words))) : h("p", null, "All done"));
    }));

  const status = {
    locked: () => h("span.status.status--locked", null, h("strong", null, "Locked - Complete Love of Powder Basic Avalanche Training"), h("span.status-n", null, n + " of 5 stamps"), stampSlots(save).el),
    open: () => h("span.status.status--open", null, h("b.lop-sign", null, "Open"), h("span.status-n", null, safety.HONEST.open)),
    closed: () => h("span.status.status--closed", null, h("b.lop-sign", null, "Closed", ja(content.SIGNS_JA.closed)), h("span.status-n", null, safety.HONEST.closed))
  }[gate]();

  const gateSign = sign({
    id: "gate", name: "Off-Piste Gate", word: R.gate.ja, sym: "gate", tone: "night", dir: "plate", size: "sign--gate is-" + gate,
    sub: { locked: "Enter the Gate Training Hut", open: "The deep birch run", closed: "Come back next ride" }[gate],
    attrs: gate === "closed" ? { "aria-disabled": "true" } : {},
    onclick: () => { if (gate === "locked") game.act("gate"); else if (gate === "open") game.act("choose", { run: "gate" }); else ctx.say?.(safety.HONEST.closed); }
  });
  const hung = h("div.gate-hung", null, gateSign, h("span.links", { "aria-hidden": "true" }), status);
  gateSign.setAttribute("aria-describedby", status.id = "gate-status");

  const head = h("div.post-head.post-head--summit", null,
    h("span.bolt.bolt--t", { "aria-hidden": "true" }), h("span.bolt.bolt--b", { "aria-hidden": "true" }),
    h("p.lop-sign", null, "Summit", ja(content.SIGNS_JA.summit)), h("p.lop-num", null, num(s.alt) + " m"));

  const siteBox = siteQuickNav(ctx);
  const siteBtn = h("button.tab.tab--site", {
    type: "button",
    "aria-expanded": "false",
    onclick: () => {
      siteBox.hidden = !siteBox.hidden;
      siteBtn.setAttribute("aria-expanded", String(!siteBox.hidden));
    }
  }, "Love of Powder Site");

  const el = h("section", { "aria-label": "The top of the mountain" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "The top of the mountain. Three ways down."),
    specCards,
    post("summit", "Three ways down", head, [
      sign({ id: "groomed", name: R.groomed.name, word: R.groomed.ja, sub: best("groomed"), sym: "groomed", dir: "left", onclick: pick("groomed") }),
      sign({ id: "park", name: R.park.name, word: R.park.ja, sub: best("park"), sym: "park", dir: "right", onclick: pick("park") }),
      hung
    ]),
    board,
    h("div.corner", null,
      siteBtn,
      h("button.tab", { type: "button", onclick: () => ctx.open("square", { swap: true }) }, "Rider & Gear"),
      h("button.tab", { type: "button", onclick: () => ctx.open("inspect", { id: "board" }) }, "Notice Board"),
      h("button.tab", { type: "button", onclick: () => game.act("home") }, symbol("down"), h("span", null, "Back to the village")),
      gate === "open" ? h("button.tab", { type: "button", onclick: () => game.act("gate") }, symbol("gate"), h("span", null, "Visit the hut")) : null),
    siteBox,
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  const off = arrowKeys(el, ".sign");
  const hello = { locked: "The gate is locked. " + n + " of 5 stamps.", open: "The gate is open. " + safety.HONEST.open, closed: "The gate is closed. " + safety.HONEST.closed }[gate];
  return {
    el, leaves: 260, hello: "The top of the mountain. " + hello,
    focus: () => (from === "gate" ? gateSign : el.querySelector?.("[data-start]"))?.focus?.({ preventScroll: true }),
    destroy: off
  };
}
