// The outdoor turntable and the optional lodge rack edit the same saved kit.
// Includes 4 curated outfit presets, a safe Shuffle Look randomizer (always keeps helmet on),
// and a live Active-Setup Summary Strip while preserving all 4 tabs and helmet double-confirm safety.
import { h, clock, num } from "../parts/dom.js";
import { runs } from "../parts/symbols.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

const button = (label, onclick, cls = "", attrs = {}) =>
  h("button" + cls, { type: "button", onclick, ...attrs }, label);

export const OUTFIT_PRESETS = [
  {
    id: "hokkaido_pow",
    name: "Hokkaido Pow",
    kit: {
      ride: "ski", skiType: "powder", skiWidth: "wide", poles: "none", bootStyle: "alpine",
      jacketStyle: "shell", jacket: "snow", trim: "bluebird", pantsStyle: "bib", pants: "bluebird",
      scarf: "gaiter", scarfColour: "night", gloveStyle: "mitts", gloves: "night",
      head: "helmet", helmet: "snow", helmetSticker: "japan", helmetTopper: "none",
      eyewear: "goggles_cyl", lens: "bluebird", deckGraphic: "birch", deck: "snow", boots: "snow", bindings: "bluebird"
    }
  },
  {
    id: "parkstyle_pro",
    name: "Parkstyle Pro",
    kit: {
      ride: "board", boardType: "park", boardWidth: "standard", stanceWidth: "wide", bindingAngles: "park12",
      jacketStyle: "coach", jacket: "torii", trim: "snow", pantsStyle: "baggy", pants: "night",
      scarf: "none", gloveStyle: "gloves", gloves: "snow",
      head: "helmet", helmet: "night", helmetSticker: "lop", helmetTopper: "cam",
      eyewear: "goggles_sph", lens: "larch", deckGraphic: "checker", deck: "torii", boots: "night", bindings: "snow"
    }
  },
  {
    id: "retro_90s",
    name: "Retro 90s",
    kit: {
      ride: "ski", skiType: "park", skiWidth: "standard", poles: "short_park", bootStyle: "freestyle",
      jacketStyle: "anorak", jacket: "plum", trim: "larch", pantsStyle: "baggy", pants: "bluebird",
      scarf: "scarf", scarfColour: "torii", gloveStyle: "trigger", gloves: "bluebird",
      head: "helmet", helmet: "larch", helmetSticker: "stripes", helmetTopper: "none",
      eyewear: "goggles_retro", lens: "blossom", deckGraphic: "sunset", deck: "plum", boots: "larch", bindings: "torii"
    }
  },
  {
    id: "midnight_stealth",
    name: "Midnight Stealth",
    kit: {
      ride: "board", boardType: "powder", boardWidth: "wide", stanceWidth: "medium", bindingAngles: "allmtn",
      jacketStyle: "puffer", jacket: "night", trim: "bluebird", pantsStyle: "cargo", pants: "night",
      scarf: "gaiter", scarfColour: "night", gloveStyle: "mitts", gloves: "night",
      head: "helmet", helmet: "night", helmetSticker: "bear", helmetTopper: "none",
      eyewear: "goggles_cyl", lens: "night", deckGraphic: "topo", deck: "night", boots: "night", bindings: "night"
    }
  }
];

function summarizeKit(kit, K) {
  const parts = [];
  const board = kit.ride === "board";
  parts.push(board ? "Board" : "Skis");
  if (board) {
    parts.push(K.options.boardType[kit.boardType] || kit.boardType);
    const w = K.widths.find(([id]) => id === kit.boardWidth)?.[1];
    if (w) parts.push(w);
  } else {
    parts.push(K.options.skiType[kit.skiType] || kit.skiType);
    parts.push(K.options.poles[kit.poles] || kit.poles);
  }
  parts.push(K.options.head[kit.head] || "Helmet");
  if (kit.specialCape === "lop_cape") parts.push("Cape ON");
  return parts;
}

// Keep the requested hat out of the saved profile until both decisions are complete.
function helmetWarning(commit) {
  const dialog = h("dialog.helmet-warning", { role: "alertdialog", "aria-label": "Helmet safety", "aria-describedby": "helmet-message" });
  const keep = () => { dialog.close(); commit("helmet"); };
  dialog.addEventListener("cancel", e => { e.preventDefault(); keep(); });
  function show(second, target) {
    const back = button(second ? "Put Helmet Back On" : "Keep Helmet On", keep, ".lop-btn");
    dialog.replaceChildren(
      h("p.lop-sign", null, second ? "Helmet safety · 2 of 2" : "Helmet safety · 1 of 2"),
      h("p", { id: "helmet-message" }, second
        ? "Are you sure you want to remove your helmet? Head injuries on snow are serious and permanent. Click below a second time to confirm you are riding without a helmet at your own risk."
        : "Serious Safety Warning: Proceeding onto the mountain without a helmet is strongly irresponsible and not advised. We cannot force anyone to wear a helmet, so by removing it you proceed entirely at your own risk."),
      back, button(second ? "Yes, Remove Helmet (My Own Risk)" : "Continue Without Helmet", e => {
        if (!second) { show(true, target); return; }
        if (e.detail > 1) return;
        dialog.close(); commit(target);
      }, ".risk"));
    if (!dialog.open) dialog.showModal();
    back.focus();
  }
  return { dialog, show };
}

function pickRandom(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function shuffleKitSafe(K, rng = Math.random) {
  const colourIds = K.colours.map((c) => c[0]);
  const optKeys = (k) => Object.keys(K.options[k]);
  return {
    ride: pickRandom(["ski", "board"], rng),
    stance: pickRandom(["regular", "goofy"], rng),
    boardType: pickRandom(optKeys("boardType"), rng),
    boardWidth: pickRandom(K.widths.map((w) => w[0]), rng),
    stanceWidth: pickRandom(optKeys("stanceWidth"), rng),
    bindingAngles: pickRandom(optKeys("bindingAngles"), rng),
    skiType: pickRandom(optKeys("skiType"), rng),
    skiWidth: pickRandom(K.widths.map((w) => w[0]), rng),
    poles: pickRandom(optKeys("poles"), rng),
    bootStyle: pickRandom(optKeys("bootStyle"), rng),
    deckGraphic: pickRandom(optKeys("deckGraphic"), rng),
    deck: pickRandom(colourIds, rng),
    boots: pickRandom(colourIds, rng),
    bindings: pickRandom(colourIds, rng),
    jacketStyle: pickRandom(optKeys("jacketStyle"), rng),
    jacket: pickRandom(colourIds, rng),
    trim: pickRandom(colourIds, rng),
    pantsStyle: pickRandom(optKeys("pantsStyle"), rng),
    pants: pickRandom(colourIds, rng),
    scarf: pickRandom(optKeys("scarf"), rng),
    scarfColour: pickRandom(colourIds, rng),
    gloveStyle: pickRandom(optKeys("gloveStyle"), rng),
    gloves: pickRandom(colourIds, rng),
    // Safety invariant: Shuffle Look NEVER removes the helmet.
    head: "helmet",
    helmet: pickRandom(colourIds, rng),
    helmetSticker: pickRandom(optKeys("helmetSticker"), rng),
    helmetTopper: pickRandom(optKeys("helmetTopper"), rng),
    eyewear: pickRandom(optKeys("eyewear"), rng),
    lens: pickRandom(colourIds, rng)
  };
}

function wardrobe(ctx, creator) {
  const { game, save, content: { KIT: K } } = ctx;
  const kit = save.data.rider, heading = firstHeading("h2", "lop-small-title", "Create your rider");
  const view = { label: "Create your rider", focus: () => heading.focus() };
  const summary = h("div.gear-summary", { role: "status", "aria-live": "polite", "aria-label": "Active rider setup" });
  const fields = h("div.gear-fields", { role: "tabpanel", tabindex: "0" });
  const tabs = h("div.gear-tabs", { role: "tablist", "aria-label": "Customise rider" });
  const warning = helmetWarning(value => change("head", value));
  let page = 0;

  function paintSummary() {
    summary.replaceChildren(...summarizeKit(kit, K).map((label) =>
      h("span.gear-summary-pill", { class: label === "Cape ON" ? "is-cape" : "" }, label)));
  }

  function applyKitPatch(patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (k === "head" && v !== "helmet") continue;
      save.rider(k, v);
    }
    paint();
  }

  const presetRow = h("div.gear-presets", { role: "group", "aria-label": "Outfit presets" },
    OUTFIT_PRESETS.map((preset) =>
      button(preset.name, () => {
        applyKitPatch(preset.kit);
        ctx.say?.("Applied " + preset.name + " preset.");
      }, ".gear-preset-btn")),
    button("Shuffle Look", () => {
      applyKitPatch(shuffleKitSafe(K));
      ctx.say?.("Shuffled rider look. Helmet stays on.");
    }, ".gear-preset-btn.gear-shuffle-btn"));

  function change(key, value) {
    save.rider(key, value);
    const scroll = fields.scrollTop;
    paint();
    fields.querySelector('[data-part="' + key + '"]' + (key === "specialCape" ? "" : '[aria-pressed="true"]'))?.focus({ preventScroll: true });
    fields.scrollTop = scroll;
  }
  function row(key, label, choices) {
    const list = choices || (K.options[key] ? Object.entries(K.options[key]) : K.colours);
    const title = list === K.colours ? label + " · " + list.find(c => c[0] === kit[key])?.[1] : label;
    return h("fieldset", null, h("legend", null, title), h("div.gear-options", null,
      list.map(([id, name, colour]) => button(colour ? h("span.lop-sr", null, name) : name, () => {
        if (kit[key] === id) return;
        if (key === "head" && id !== "helmet") warning.show(false, id);
        else change(key, id);
      }, colour ? ".gear-swatch" : ".gear-option", {
        "aria-pressed": kit[key] === id, title: name, "data-part": key, style: colour ? "--swatch:" + colour : null
      }))));
  }
  function paint() {
    paintSummary();
    const board = kit.ride === "board", helmet = kit.head === "helmet";
    if (page === 0) fields.replaceChildren(
      row("ride", "Ride", K.rides),
      ...(board ? [row("boardType", "Board shape"), row("boardWidth", "Board width", K.widths),
        row("stance", "Stance", K.stances), row("stanceWidth", "Binding spacing"), row("bindingAngles", "Front / rear angles")]
        : [row("skiType", "Ski shape"), row("skiWidth", "Ski width", K.widths), row("poles", "Poles"), row("bootStyle", "Ski boots")]),
      row("deckGraphic", "Topsheet"), row("deck", "Base colour"), row("boots", "Boots"), row("bindings", "Bindings"));
    if (page === 1) fields.replaceChildren(
      row("jacketStyle", "Jacket"), row("jacket", "Fabric"), row("trim", "Trim"),
      row("pantsStyle", "Pants"), row("pants", "Pants colour"), row("scarf", "Neckwear"),
      ...(kit.scarf !== "none" ? [row("scarfColour", "Neckwear colour")] : []),
      row("gloveStyle", "Gloves"), row("gloves", "Glove colour"));
    if (page === 2) fields.replaceChildren(
      row("head", "Headwear"), row("helmet", helmet ? "Helmet colour" : "Hat colour"),
      ...(helmet ? [row("helmetSticker", "Sticker"), row("helmetTopper", "Topper")] : []),
      row("eyewear", "Goggles and sunnies"), row("lens", "Lens tint"));
    if (page === 3) {
      const earned = save.data.capeUnlocked, on = kit.specialCape === "lop_cape";
      const stats = [["Chair rides", num(save.data.rides)]];
      for (const { id, name } of Object.values(runs(ctx.content))) {
        const r = save.data.runs[id];
        if (r?.count) stats.push([name, num(r.count) + (r.count === 1 ? " run" : " runs") + ", best " + clock(r.best)]);
      }
      stats.push(["Safety stamps", save.stampCount() + " of 5"],
        ["Glasses on the sill", ctx.content.RESORTS.filter(r => save.hasGlass(r.id)).length + " of " + ctx.content.RESORTS.length]);
      fields.replaceChildren(h("div.cape-pass", null,
        h("img", { src: ctx.asset("brand/wordmark.svg"), alt: "Love of Powder" }),
        h("h3.lop-small-title", null, "Love of Powder Cape"),
        h("p", null, earned ? "Unlocked. You earned your cape on the mountain." : "Finish a run or land a trick to unlock it. You can try it on now."),
        button(on ? "Remove Cape" : earned ? "Equip Cape" : "Equip Cape (Test Preview)", () => {
          change("specialCape", on ? "none" : "lop_cape");
          if (creator && !on) game.act("preview", { back: true, focus: "full" });
        }, ".lop-btn", { "data-part": "specialCape", "aria-pressed": on })),
        h("section.winter", null, h("h3", null, "Your winter"),
          h("dl", null, stats.map(([key, value]) => h("div", null, h("dt", null, key), h("dd.lop-num", null, value))))));
    }
  }
  const labels = ["Ride & Gear", "Outfit", "Head & Eyewear", "Specials"];
  function select(index) {
    page = index;
    Array.from(tabs.children).forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === page));
      tab.tabIndex = i === page ? 0 : -1;
    });
    fields.setAttribute("aria-label", labels[page]);
    paint(); fields.scrollTop = 0;
    if (creator) game.act("preview", { focus: "full", back: index === 3 });
  }
  labels.forEach((label, i) => tabs.append(button(label, () => select(i), "", { role: "tab" })));
  tabs.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    select(e.key === "Home" ? 0 : e.key === "End" ? 3 : (page + (e.key === "ArrowLeft" ? 3 : 1)) % 4);
    tabs.children[page].focus();
  });
  select(0);
  view.el = h("section.gear-card", null,
    h("header", null, heading, creator ? button("Base plaza", () => game.act("plaza"), ".gear-link") : closeButton(() => view.close())),
    summary,
    presetRow,
    tabs,
    fields,
    h("footer", null, creator
      ? button("Ride the Mountain", () => game.act("ride"), ".lop-btn")
      : button("Done", () => view.close(), ".lop-btn")),
    warning.dialog);
  view.destroy = () => { if (warning.dialog.open) warning.dialog.close(); };
  return view;
}

export const squarePanel = ctx => wardrobe(ctx, false);
export function creatorView(ctx) {
  const card = wardrobe(ctx, true);
  const preview = data => ctx.game.act("preview", data);
  let x = 0;
  const stage = h("div.rider-stage", {
    onpointerdown(e) { if (e.isPrimary && e.button === 0) { x = e.clientX; stage.setPointerCapture(e.pointerId); } },
    onpointermove(e) {
      if (!stage.hasPointerCapture(e.pointerId)) return;
      preview({ angle: (e.clientX - x) * Math.PI * 2 / stage.clientWidth }); x = e.clientX;
    }
  });
  const controls = h("div.rider-controls", { role: "group", "aria-label": "Drag to rotate or use the arrows" },
    button("↶", () => preview({ angle: -Math.PI / 4 }), "", { "aria-label": "Turn left" }),
    ...[["full", "Full"], ["head", "Head"], ["gear", "Feet"]].map(([focus, label]) => button(label, () => preview({ focus }))),
    button("↷", () => preview({ angle: Math.PI / 4 }), "", { "aria-label": "Turn right" }));
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => preview({ rect: stage.getBoundingClientRect() })) : null;
  observer?.observe(stage);
  return {
    el: h("section.creator", null, h("div.rider-preview", null, stage, controls), card.el),
    focus: card.focus, hello: "Drag the rider to turn. Use Head or Feet for a closer look.",
    destroy() { observer?.disconnect(); card.destroy(); }
  };
}
