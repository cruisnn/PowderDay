// The outdoor turntable and the optional lodge rack edit the same saved kit.
import { paintDeck } from "../../js/deck-art.js";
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
  if (kit.pack === "camera") parts.push("Camera pack");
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

const patternKeys = K => Object.keys(K.options).filter(k => /pattern|^legs$/i.test(k));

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
    ...Object.fromEntries(patternKeys(K).map(k => [k, pickRandom(optKeys(k), rng)])),
    ...(K.options.pack && { pack: pickRandom(optKeys("pack"), rng) }),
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

// Miniatures use the rider's current colours. Keep the text first for plain-text controls.
const drawings = {
  ride: {
    ski: "M11 3Q8 1 7 6L3 23Q2 26 7 25L12 6ZM23 3Q20 1 19 6L15 23Q14 26 19 25L24 6ZM6 12L10 13M18 12L22 13",
    board: "M24 4Q20 0 16 5L5 16Q0 20 4 24Q8 28 12 23L23 12Q28 8 24 4ZM14 7L21 14M7 14L14 21"
  },
  head: {
    helmet: "M3 15C3 0 24 0 25 14L16 15L14 22L6 21ZM8 12H11M14 11H17M18 17L21 23L24 20",
    cap: "M3 18V14C3 3 19 3 20 15L26 18H3ZM12 6Q17 9 15 16M4 15H20",
    beanie: "M4 17Q4 7 14 7Q24 7 24 17M3 17H25V23H3ZM11 5A3 3 0 1 1 17 5A3 3 0 1 1 11 5M11 11L10 15M17 11L18 15"
  },
  helmetTopper: {
    visor: "M3 16C3 3 20 3 20 14L27 17L17 18L12 22H5ZM11 14H20",
    cam: "M3 5H19V18H3ZM19 10L25 7V17L19 14M11 18V23M6 23H16M7 9H10",
    ears: "M4 21L3 5L12 14Q14 13 16 14L25 5L24 21Z",
    horns: "M11 22Q0 15 4 4Q6 13 13 14H15Q22 13 24 4Q28 15 17 22Z",
    mohawk: "M4 21L2 11L9 15L8 5L15 13L19 3L20 14L26 11L23 21Z"
  },
  pack: { camera: "M5 24V10Q5 5 10 5V2H18V5Q23 5 23 10V24ZM10 5H18M8 13H20V21H8ZM12 17A2 2 0 1 1 16 17A2 2 0 1 1 12 17" },
  jacketStyle: {
    ridge: "M10 4L4 8L1 21L6 22L9 13V25H19V13L22 22L27 21L24 8L18 4ZM5 9L14 14L23 9M14 4V25",
    patrol: "M10 4L4 8L1 21L6 22L9 13V25H19V13L22 22L27 21L24 8L18 4ZM14 4V25M5 9H23M16 12V16",
    shell: "M10 4L4 8L1 21L6 22L9 13V25H19V13L22 22L27 21L24 8L18 4L14 8ZM14 8V25",
    anorak: "M10 3L4 8L1 21L6 22L9 13V25H19V13L22 22L27 21L24 8L18 3Q14 7 10 3ZM10 15H18V21H10ZM14 6V11",
    puffer: "M10 3L4 6L1 21L7 22V25H21V22L27 21L24 6L18 3ZM14 4V25M4 10H24M3 15H25M2 20H26",
    coach: "M10 3L4 7L1 21L6 22L9 13V25H19V13L22 22L27 21L24 7L18 3L14 9ZM10 3V11L14 9L18 11V3M14 9V25"
  },
  eyewear: {
    goggles_cyl: "M2 8Q14 5 26 8L24 19H17L14 16L11 19H4ZM7 13L10 10",
    goggles_sph: "M2 11C2 5 26 5 26 11Q26 24 14 17Q2 24 2 11Z",
    goggles_retro: "M2 10Q6 7 13 11Q11 20 6 20Q2 19 2 10ZM26 10Q22 7 15 11Q17 20 22 20Q26 19 26 10ZM7 6H21",
    sunnies_sport: "M1 9H27L22 18H16L14 12L12 18H6Z",
    sunnies_wayfarer: "M2 9H12L11 18H5ZM16 9H26L23 18H17ZM12 11H16",
    sunnies_round: "M2 14A5 5 0 1 0 12 14A5 5 0 1 0 2 14M12 13H16M16 14A5 5 0 1 0 26 14A5 5 0 1 0 16 14"
  }
};

function miniature(key, id) {
  const path = id === "none" ? "M4 14A10 10 0 1 0 24 14A10 10 0 1 0 4 14M7 21L21 7" : drawings[key]?.[id];
  if (!path) return null;
  return h("span.gear-icon", { "aria-hidden": true,
    html: `<svg viewBox="0 0 28 28" fill="var(--fabric, none)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>` });
}

function deckSample(id, asset) {
  const print = h("span.gear-print", { "data-print": id, "aria-hidden": true });
  if (typeof Path2D === "function") {
    const canvas = h("canvas", { width: 100, height: 500 });
    const context = canvas.getContext("2d");
    if (context && paintDeck(context, id, 100, 500)) print.append(canvas);
  }
  if (id === "lop_peaks") print.append(h("img", { alt: "", src: asset("brand/icon-512.png") }));
  return print;
}

function wardrobe(ctx, preview, creator) {
  const needsPack = ctx.game.state.phase === "run" && ctx.game.state.run === "gate";
  const { game, save, content: { KIT: K } } = ctx;
  const colours = Object.fromEntries(K.colours.map(([id, , hex]) => [id, hex]));
  const prints = new Map();
  const label = creator ? "Create your rider" : "Customize Rider";
  const kit = save.data.rider, heading = firstHeading("h2", "lop-small-title", label);
  const view = { label, focus: () => heading.focus() };
  const summary = h("div.gear-summary", { role: "status", "aria-live": "polite", "aria-label": "Active rider setup" });
  const fields = h("div.gear-fields", { role: "tabpanel", tabindex: "0" });
  const tabs = h("div.gear-tabs", { role: "tablist", "aria-label": "Customize Rider" });
  const warning = helmetWarning(value => change("head", value));
  let page = 0;

  function paintSummary() {
    summary.replaceChildren(summarizeKit(kit, K).join(" · "));
  }

  function applyKitPatch(patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (k === "head" && v !== "helmet" || needsPack && k === "pack") continue;
      save.rider(k, v);
    }
    preview?.({ focus: "full", back: false });
    paint();
    presetRow.querySelector("summary")?.focus({ preventScroll: true });
  }

  const presetRow = h("details.gear-presets", null, h("summary", null, "Outfit presets"),
    h("div.gear-looks", null,
    OUTFIT_PRESETS.map((preset) =>
      button([preset.name, h("span.gear-palette", { "aria-hidden": true },
        ["jacket", "trim", "pants"].map(key => h("i", { style: "--swatch:" + colours[preset.kit[key]] })))], () => {
        applyKitPatch(preset.kit);
        ctx.say?.("Applied " + preset.name + " preset.");
      }, ".gear-preset-btn")),
    button("Shuffle Look", () => {
      applyKitPatch(shuffleKitSafe(K));
      ctx.say?.("Shuffled rider look. Helmet stays on.");
    }, ".gear-preset-btn.gear-shuffle-btn")));

  function change(key, value) {
    save.rider(key, value);
    if (page === 0) preview?.({ focus: key === "ride" ? "full" : "gear", back: false });
    if (page === 1) preview?.({ focus: "full", back: key === "pack" });
    if (page === 3 && key === "edgeLight") preview({ focus:"gear", back:false });
    if (page === 3 && key === "streamer") preview({ focus:"full", back:true });
    if (page === 3 && key === "headlamp") {
      preview({ focus:"head", back:false });
      if (kit.ride === "board") preview({ angle:kit.stance === "goofy" ? 1.28 : -1.56 });
    }
    if (page === 2) {
      preview?.({ focus: "head", back: false });
      if (key === "helmetSticker") preview?.({ angle: .94 });
    }
    const scroll = fields.scrollTop;
    paint();
    fields.querySelector('[data-part="' + key + '"]' + (key === "specialCape" ? "" : '[aria-pressed="true"]'))?.focus({ preventScroll: true });
    fields.scrollTop = scroll;
  }
  function row(key, label, choices) {
    const list = choices || (K.options[key] ? Object.entries(K.options[key]) : K.colours);
    const selected = list.find(c => c[0] === kit[key])?.[1];
    const ink = { head: kit.helmet, jacketStyle: kit.jacket, eyewear: kit.lens, ride: kit.deck }[key];
    return h("fieldset", { "data-field": key },
      h("legend", null, label, (list === K.colours || key === "deckGraphic") && selected && h("span", null, selected)),
      h("div.gear-options", { class: list === K.colours ? "gear-colours" : "" },
        list.map(([id, name, colour]) => {
          let visual = miniature(key, id);
          if (key === "deckGraphic") {
            // Reuse painted canvases as fields change. Legacy prints inherit the base colour.
            if (!prints.has(id)) prints.set(id, deckSample(id, ctx.asset));
            visual = prints.get(id);
          }
          if (key === "helmetSticker" && id === "lop") visual = h("img.gear-icon", { alt: "", src: ctx.asset("brand/icon-512.png") });
          return button(colour ? h("span.lop-sr", null, name) : [name, visual], () => {
            if (kit[key] === id) return;
            if (key === "head" && kit.head === "helmet" && id !== "helmet") warning.show(false, id);
            else change(key, id);
          }, colour ? ".gear-swatch" : ".gear-option", {
            "aria-pressed": kit[key] === id, title: name, "data-part": key, "data-choice": id,
            style: colour ? "--swatch:" + colour : ink ? "--fabric:" + colours[ink] : null
          });
        })));
  }

  function group(title, ...rows) {
    return h("section.gear-group", null, h("h3.lop-sign", null, title), rows);
  }

  const patterns = patternKeys(K);
  const trousers = key => /pants|legs|trouser/i.test(key);
  function clearAttachments() {
    save.rider("helmetTopper", "none");
    change("helmetSticker", "none");
    fields.querySelector('[data-part="helmetTopper"][aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  function paint() {
    paintSummary();
    const board = kit.ride === "board", helmet = kit.head === "helmet";
    fields.style?.setProperty("--deck", colours[kit.deck]);
    if (page === 0) fields.replaceChildren(
      presetRow, row("ride", "Ride", K.rides),
      row("deckGraphic", "Topsheet"), row("deck", "Base colour"),
      board ? group("Board setup", row("boardType", "Board shape"), row("boardWidth", "Board width", K.widths),
        row("stance", "Stance", K.stances), row("stanceWidth", "Binding spacing"), row("bindingAngles", "Front / rear angles"))
        : group("Ski setup", row("skiType", "Ski shape"), row("skiWidth", "Ski width", K.widths),
          row("poles", "Poles"), row("bootStyle", "Ski boots")),
      group("Boots & bindings", row("boots", "Boots"), row("bindings", "Bindings")));
    if (page === 1) fields.replaceChildren(
      presetRow, needsPack ? h("p", null, "Backpack required on Backcountry.") : row("pack", "Pack"),
      group("Outerwear", row("jacketStyle", "Jacket"), patterns.filter(k => !trousers(k)).map(k => row(k, "Jacket pattern")),
        K.options.fit && row("fit", "Fit"),
        row("jacket", "Fabric"), row("trim", "Trim"), row("pantsStyle", "Pants"),
        patterns.filter(trousers).map(k => row(k, "Pants pattern")), row("pants", "Pants colour"),
        K.options.art && row("art", "Artwork"), K.options.art && row("ink", "Ink")),
      group("Accessories", row("scarf", "Neckwear"), kit.scarf !== "none" && row("scarfColour", "Neckwear colour"),
        row("gloveStyle", "Gloves"), row("gloves", "Glove colour")));
    if (page === 2) fields.replaceChildren(
      row("head", "Headwear"), kit.head !== "none" && row("helmet", helmet ? "Helmet colour" : "Hat colour"),
      ...(helmet ? [group("Helmet attachments",
        button("Clear attachments", clearAttachments, ".gear-remove", {
          disabled: kit.helmetSticker === "none" && kit.helmetTopper === "none" }),
        row("helmetTopper", "Topper"), row("helmetSticker", "Sticker"))] : []),
      group("Eyewear", row("eyewear", "Goggles and sunnies"), kit.eyewear !== "none" && row("lens", "Lens tint")),
      ...(K.options.skin ? [row("skin", "Skin tone")] : []));
    if (page === 3) {
      const earned = save.data.capeUnlocked, on = kit.specialCape === "lop_cape";
      const stats = [["Chair rides", num(save.data.rides)]];
      for (const { id, name } of Object.values(runs(ctx.content))) {
        const r = save.data.runs[id];
        if (r?.count) stats.push([name, num(r.count) + (r.count === 1 ? " run" : " runs") + ", best " + clock(r.best)]);
      }
      stats.push(["Safety stamps", save.stampCount() + " of 5"],
        ["Glasses on the sill", ctx.content.RESORTS.filter(r => save.hasGlass(r.id)).length + " of " + ctx.content.RESORTS.length]);
      fields.replaceChildren(
        group("Alpine kit",
          row("streamer","Wind streamer",[["none","Off"],["patrol","Patrol red"],["fjord","Glacier blue"]]),
          row("edgeLight",board ? "Board edges" : "Ski edges",[["none","Off"],["ice","Ice blue"],["ember","Ember"],["aurora","Aurora"]]),
          helmet ? row("headlamp","Helmet lamp",[["none","Off"],["beam","White"],["dusk","Amber"]])
            : h("p",null,"Wear a helmet to fit the lamp.")),
        h("div.cape-pass", null,
        h("img", { src: ctx.asset("brand/wordmark.svg"), alt: "Love of Powder" }),
        h("h3.lop-small-title", null, "Love of Powder Cape"),
        h("p", null, earned ? "Unlocked. You earned your cape on the mountain." : "Finish a run or land a trick to unlock it. You can try it on now."),
        button(on ? "Remove Cape" : earned ? "Equip Cape" : "Equip Cape (Test Preview)", () => {
          change("specialCape", on ? "none" : "lop_cape");
          preview?.({ back: true, focus: "full" });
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
    preview?.({ focus: index === 2 ? "head" : "full", back: index === 3 });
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
    h("header", null, h("div", null, heading, summary), creator && game.state.fromTitle ? button("Back to title", () => game.act("backToTitle"), ".gear-link") : creator ? button(game.state.returnToRack ? "Back to rack" : "Base plaza", () => game.act("plaza"), ".gear-link") : closeButton(() => view.close())),
    tabs,
    fields,
    h("footer", null, creator
      ? button("Ride the Mountain", () => game.act("ride"), ".lop-btn")
      : button("Done", () => view.close(), ".lop-btn")),
    warning.dialog);
  view.destroy = () => { if (warning.dialog.open) warning.dialog.close(); };
  return view;
}

export const squarePanel = ctx => studioView(ctx, false);
export const creatorView = ctx => studioView(ctx, true);
function studioView(ctx, creator) {
  const zooms = [["full", "Full"], ["head", "Head"], ["gear", "Feet"]].map(([focus, label]) =>
    button(label, () => preview({ focus }), "", { "data-focus": focus }));
  function preview(data) {
    if (data.focus) for (const zoom of zooms) zoom.setAttribute("aria-pressed", String(zoom.getAttribute("data-focus") === data.focus));
    ctx.game.act("preview", data);
  }
  if (!creator) ctx.game.act("studio", { on:true });
  const card = wardrobe(ctx, preview, creator);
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
    ...zooms,
    button("↷", () => preview({ angle: Math.PI / 4 }), "", { "aria-label": "Turn right" }));
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => preview({ rect: stage.getBoundingClientRect() })) : null;
  observer?.observe(stage);
  const view = {
    label: card.label,
    el: h("section.creator", null, h("div.rider-preview", null, stage, controls), card.el),
    focus: card.focus, hello: "Drag the rider to turn. Use Head or Feet for a closer look.",
    destroy() {
      observer?.disconnect();
      card.destroy();
      if (!creator) ctx.game.act("studio", { on:false });
    }
  };
  card.close = () => view.close();
  return view;
}
