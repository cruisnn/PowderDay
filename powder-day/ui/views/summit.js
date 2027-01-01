// 7.6 The top of the mountain. Rich 3-Run Spec Cards + classic enamel signs,
// 1-click Customize Gear access, and a Back-to-Website switcher without refreshing.
import { h, ja, num, clock, bin } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { stampSlots } from "../parts/things.js";
import { sign, post, arrowKeys } from "../parts/signs.js";
import { GOALS, medal } from "../../js/style.js";

const RUN_SPECS = {
  groomed: {
    badge: "Bluebird Alpine",
    summary: "Carve wide turns on corduroy. Follow the cat tracks or head into the trees."
  },
  park: {
    badge: "Slopestyle Park",
    summary: "Cross between Blue and Red, ride the pipe or follow the pump track. Best five tricks count."
  },
  gate: {
    badge: "Backcountry Gate",
    summary: "Drop through the steep chute into open birch glades and rolling powder."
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

  const needsPack = () => gate === "open" && save.data.rider.pack !== "camera";
  const gateAction = (equipPack = false) => {
    if (gate === "locked") game.act("gate");
    else if (gate === "open") game.act("choose", { run: "gate", equipPack });
    else ctx.say?.(safety.HONEST.closed);
  };
  const gateButton = h("button.lop-btn.summit-spec-btn", {
    type: "button", disabled: gate === "closed", onclick: () => gateAction(needsPack())
  }, gate === "locked" ? "Enter Training Hut" : "Gate Closed");
  const gateDescription = h("p.summit-spec-desc", null, RUN_SPECS.gate.summary);

  const specCards = h("section.summit-specs", { "aria-label": "Compare the three runs" },
    h("div.summit-specs-head", null,
      h("h2.lop-sign", null, s.testMode ? "Test runs · Unsaved" : "Choose Your Line"),
      h("button.lop-btn.lop-btn--quiet.summit-gear-btn", { type: "button", onclick: () => ctx.open("square", { swap: true }) }, "Customize Gear")),
    h("div.summit-spec-grid", null,
      ["groomed", "park", "gate"].map((id) => {
        return h("article.summit-spec-card", { "data-run": id, class: "is-" + (id === "gate" ? gate : "open") },
          h("div.summit-spec-top", null,
            symbol(R[id].sym),
            h("span.summit-spec-badge", null, RUN_SPECS[id].badge)),
          h("h3.lop-sign", null, id === "park" ? "Terrain Park" : R[id].name),
          id === "gate" ? gateDescription : h("p.summit-spec-desc", null, RUN_SPECS[id].summary),
          h("p.summit-spec-best.lop-num", null, best(id)),
          id === "gate" ? gateButton : h("button.lop-btn.summit-spec-btn", { type: "button", onclick: pick(id) }, "Drop " + R[id].name));
      })));

  // What to try next on each run: the first two goals not done yet.
  // Older saves may include goals for the retired flags and letters.
  const completed = GOALS.filter((g) => save.data.goals[g.id]).length;
  const board = h("aside.goals", { "aria-label": "Goals" },
    h("h2.lop-sign", null, "Goals", h("span.lop-num", null, completed + " of " + GOALS.length)),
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
    sub: { locked: "Enter the Gate Training Hut", open: "Blaize is waiting at the gate", closed: "Come back next ride" }[gate],
    attrs: gate === "closed" ? { "aria-disabled": "true" } : {},
    onclick: () => gateAction()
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
    h("div.summit-lower", null, post("summit", "Three ways down", head, [
      sign({ id: "groomed", name: R.groomed.name, word: R.groomed.ja, sub: best("groomed"), sym: "groomed", dir: "left", onclick: pick("groomed") }),
      sign({ id: "park", name: R.park.name, word: R.park.ja, sub: best("park"), sym: "park", dir: "right", onclick: pick("park") }),
      hung
    ]), board),
    h("div.corner", null,
      siteBtn,
      h("button.tab", { type: "button", onclick: () => ctx.open("square", { swap: true }) }, "Rider & Gear"),
      h("button.tab", { type: "button", onclick: () => ctx.open("inspect", { id: "board" }) }, "Notice Board"),
      h("button.tab", { type: "button", onclick: () => game.act("home") }, symbol("down"), h("span", null, "Back to the village")),
      gate === "open" ? h("button.tab", { type: "button", onclick: () => game.act("gate") }, symbol("gate"), h("span", null, "Visit the hut")) : null),
    siteBox,
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")));

  const cleanup = bin();
  cleanup.add(arrowKeys(el, ".sign"));
  const focusPack = () => {
    gateButton.focus({ preventScroll: true });
    gateButton.scrollIntoView({ block: "center" });
  };
  if (gate === "open") {
    const paintPack = () => {
      const missing = needsPack();
      gateButton.toggleAttribute("data-equip-pack", missing);
      gateButton.textContent = missing ? "Equip backpack & ride" : "Drop Off-Piste";
      gateDescription.textContent = missing ? "You need a backpack to ride off-piste. You can ride the piste and park without one." : RUN_SPECS.gate.summary;
      gateSign.querySelector(".sign-sub").textContent = missing ? "Backpack required" : "Blaize is waiting at the gate";
    };
    paintPack();
    cleanup.add(save.on((_, what) => { if (what === "rider") paintPack(); }));
    cleanup.add(game.on("packRequired", () => {
      if (el.inert) return;
      focusPack();
      ctx.say?.("Backpack required off-piste. Equip your backpack to ride.");
    }));
  }
  const hello = { locked: "The gate is locked. " + n + " of 5 stamps.", open: "The gate is open. " + safety.HONEST.open, closed: "The gate is closed. " + safety.HONEST.closed }[gate];
  return {
    el, leaves: 260, hello: "The top of the mountain. " + hello,
    focus() {
      if (from === "gate" && needsPack()) focusPack();
      else (from === "gate" ? gateSign : el.querySelector("[data-start]")).focus({ preventScroll: true });
    },
    destroy: cleanup.empty
  };
}
