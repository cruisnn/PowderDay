import { h, num, clock, bin } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { arrowKeys } from "../parts/signs.js";
import { GOALS, medal } from "../../js/style.js";

const RUN_SPECS = {
  groomed: {
    badge: "Bluebird Alpine",
    summary: "Carve wide turns on corduroy. Follow the cat tracks or head into the trees."
  },
  park: {
    badge: "Slopestyle Park",
    summary: "Take the centre jumps, ride Blue or Red rails, or drop into the Pipe. Best five tricks count."
  },
  gate: {
    badge: "Backcountry Gate",
    summary: "Drop through the steep chute into open birch glades and rolling powder."
  }
};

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
  const gateDescription = h("p.summit-spec-desc", null, gate === "closed" ? safety.HONEST.closed : gate === "locked" ? n + " of 5 stamps. Finish training to open the gate." : RUN_SPECS.gate.summary);

  const specCards = h("section.summit-specs", { "aria-label": "Compare the three runs" },
    h("div.summit-specs-head", null,
      h("h2.lop-sign", null, s.testMode ? "Test runs · Unsaved" : "Choose Your Line")),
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
  const board = h("details.goals", { "aria-label": "Goals" },
    h("summary.lop-sign", null, "Goals ", h("span.lop-num", null, completed + " of " + GOALS.length)),
    ["groomed", "park", ...(gate === "locked" ? [] : ["gate"])].map((id) => {
      const mine = GOALS.filter((g) => g.run === id), todo = mine.filter((g) => !save.data.goals[g.id]);
      return h("section", null, h("h3", null, R[id].name, h("span.lop-num", null, mine.length - todo.length + "/" + mine.length)), todo.length ? h("ul", null, todo.slice(0, 2).map((g) => h("li", null, g.words))) : h("p", null, "All done"));
    }));

  const el = h("section", { "aria-label": "The top of the mountain" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "The top of the mountain. Three ways down."),
    h("div.corner", null,
      h("button.tab", { type: "button", onclick: () => ctx.open("square", { swap: true }) }, "Customize Rider")),
    h("button.tab.tab--settings", { type: "button", onclick: () => ctx.open("settings") }, symbol("dial"), h("span", null, "Settings")),
    specCards, board);

  const cleanup = bin();
  cleanup.add(arrowKeys(el, ".summit-spec-btn:not(:disabled)"));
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
      else (from === "gate" ? gateButton : el.querySelector("[data-start]")).focus({ preventScroll: true });
    },
    destroy: cleanup.empty
  };
}
