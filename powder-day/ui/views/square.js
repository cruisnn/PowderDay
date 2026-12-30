// The outdoor turntable and the optional lodge rack edit the same saved kit.
import { h, clock, num } from "../parts/dom.js";
import { runs } from "../parts/symbols.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

const button = (label, onclick, cls = "", attrs = {}) =>
  h("button" + cls, { type: "button", onclick, ...attrs }, label);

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

function wardrobe(ctx, creator) {
  const { game, save, content: { KIT: K } } = ctx;
  const kit = save.data.rider, heading = firstHeading("h2", "lop-small-title", "Create your rider");
  const view = { label: "Create your rider", focus: () => heading.focus() };
  const fields = h("div.gear-fields", { role: "tabpanel", tabindex: "0" });
  const tabs = h("div.gear-tabs", { role: "tablist", "aria-label": "Customise rider" });
  const warning = helmetWarning(value => change("head", value));
  let page = 0;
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
        h("section.winter", null, h("h3",null,"Your winter"),
          h("dl",null,stats.map(([key,value]) => h("div",null,h("dt",null,key),h("dd.lop-num",null,value))))));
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
    tabs, fields, h("footer", null, creator
      ? button("Ride the Mountain", () => game.act("ride"), ".lop-btn")
      : button("Done", () => view.close(), ".lop-btn")), warning.dialog);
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
    button("↶", () => preview({ angle: -Math.PI/4 }), "", { "aria-label": "Turn left" }),
    ...[["full","Full"], ["head","Head"], ["gear","Feet"]].map(([focus,label]) => button(label, () => preview({ focus }))),
    button("↷", () => preview({ angle: Math.PI/4 }), "", { "aria-label": "Turn right" }));
  const observer = new ResizeObserver(() => preview({ rect: stage.getBoundingClientRect() }));
  observer.observe(stage);
  return { el: h("section.creator", null, h("div.rider-preview", null, stage, controls), card.el),
    focus: card.focus, hello: "Drag the rider to turn. Use Head or Feet for a closer look.",
    destroy() { observer.disconnect(); card.destroy(); } };
}
