import { h } from "../parts/dom.js";
import { firstHeading } from "../parts/sheet.js";

const presets = [
  ["Auto", null], ["Bluebird", { light: 50, snow: 0 }],
  ["Storm", { light: 42, snow: 100 }], ["Aurora", { light: 100, snow: 0 }]
];
const lightName = n => n < 14 ? "Dawn" : n < 35 ? "Morning" : n < 60 ? "Midday" : n < 78 ? "Late sun" : n < 92 ? "Dusk" : "Night";

export function skyPanel({ game, save, calm }) {
  const view = { label: "Sky and snow" };
  let draft = save.setting("sky") || null;
  const light = h("input", { type: "range", min: 0, max: 100, id: "sky-light" });
  const snow = h("input", { type: "range", min: 0, max: 100, id: "sky-snow" });
  const sun = h("span.lop-num"), flakes = h("span.lop-num");
  const buttons = presets.map(([name, value]) =>
    h("button", { type: "button", onclick: () => preview(value) }, name));

  function preview(sky) {
    draft = sky;
    light.value = sky?.light ?? 50; snow.value = sky?.snow ?? 0;
    sun.textContent = sky ? lightName(sky.light) : "Follows the lift";
    flakes.textContent = sky ? sky.snow + "%" : "Auto";
    light.setAttribute("aria-valuetext", sun.textContent);
    snow.setAttribute("aria-valuetext", flakes.textContent);
    buttons.forEach((b, i) => {
      const v = presets[i][1];
      b.setAttribute("aria-pressed", String(v?.light === sky?.light && v?.snow === sky?.snow));
    });
    game.act("previewSky", { sky });
  }
  light.oninput = snow.oninput = () => preview({ light: +light.value, snow: +snow.value });
  preview(draft);
  view.el = h("div.sky-dial.lop-on-dark", null,
    firstHeading("h2", "lop-small-title", "Sky and snow"),
    h("div.sky-presets", { role: "group", "aria-label": "Sky presets" }, buttons),
    h("label", { for: light.id }, "Light", sun), light,
    h("label", { for: snow.id }, "Snowfall", flakes), snow,
    calm() ? h("p.lop-fine", null, "Calm motion keeps the lights still and leaves out falling flakes.") : null,
    h("div.sky-go", null,
      h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => view.close() }, "Cancel"),
      h("button.lop-btn", { type: "button", onclick: () => { save.setting("sky", draft); view.close(); } }, "Keep sky")));
  view.destroy = () => game.act("previewSky");
  return view;
}
