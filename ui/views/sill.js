// The camera moves along the physical counter. Only the selected resort needs a caption.
import { h, num } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { closeButton } from "../parts/sheet.js";

export function sillPanel(ctx) {
  const { content, save, game } = ctx;
  const list = [content.TROPHY.home, ...content.RESORTS], view = { label: "Lodge windowsill" };
  let index = 0;
  const name = h("select", { "aria-label": "Inspect a glass", onchange: () => select(+name.value) },
    list.map((r, i) => h("option", { value: String(i) }, r.name)));
  const count = h("span.lop-num"), note = h("p"), location = h("strong");
  const toggle = h("button.lop-btn", { type: "button", onclick() {
    if (index) save.toggleGlass(list[index].id);
  } });
  function select(i) {
    index = (i + list.length) % list.length;
    const r = list[index], has = save.hasGlass(r.id);
    name.value = String(index);
    location.textContent = r.where + (r.high ? " · " + num(r.high) + " m" : "");
    note.textContent = r.note;
    count.textContent = content.RESORTS.filter(r => save.hasGlass(r.id)).length + " / " + content.RESORTS.length + " collected";
    toggle.disabled = !index;
    toggle.textContent = !index ? save.stampCount() + " / 5 stamps" : has ? "Collected ✓" : "Add to shelf";
    toggle.setAttribute("aria-pressed", index ? has : save.gateUnlocked());
    game.act("inspect", { index });
  }
  const step = (dir, icon) => h("button.tab", { type: "button", "aria-label": dir < 0 ? "Previous glass" : "Next glass", onclick: () => select(index + dir) }, symbol(icon));
  view.el = h("div.counter", { onkeydown(e) {
    if (e.target === name || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault(); select(index + (e.key === "ArrowLeft" ? -1 : 1));
  } },
    h("header", null, h("h2.lop-sign", { tabindex: "-1", "data-first": true }, "Lodge window"), count, closeButton(() => view.close(), "Back")),
    h("div.glass-details", null,
      h("div.glass-controls", null, step(-1, "left"), name, step(1, "right"), toggle),
      h("div", { "aria-live": "polite" }, location, note)));
  view.destroy = save.on((_, what) => { if (["glasses", "stamps", "reset"].includes(what)) select(index); });
  select(0);
  return view;
}
