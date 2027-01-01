// Settings. The back of the lift ticket: you choose by punching a hole.
import { h } from "../parts/dom.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

let group = 0;
export function punch(legend, options, value, onpick, note) {
  const name = "punch-" + (++group);
  return h("fieldset.punch", null, h("legend", null, legend),
    h("div.punch-row", { class: options.length === 2 ? "is-two" : "" }, options.map(([v, text]) =>
      h("label.punch-opt", null, h("input", { type: "radio", name, value: v, checked: v === value, onchange: () => onpick(v) }), h("span.punch-hole", { "aria-hidden": "true" }), h("span", null, text)))),
    note ? h("p.lop-fine.punch-note", null, note) : null);
}

export function settingsPanel(ctx) {
  const { game, save } = ctx, s = game.state;
  const view = { label: "Settings", small: true };

  const ask = h("div.reset");
  const plain = () => { ask.replaceChildren(h("button.lop-link.linkish", { type: "button", onclick: sure }, "Reset my progress")); };
  const sure = () => {
    const no = h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => { plain(); ask.querySelector("button").focus(); } }, "Keep it");
    ask.replaceChildren(h("p.reset-ask", { id: "reset-ask" }, "This clears your stamps, your glasses, your goals and your best runs from this browser. There's no way back."),
      h("div.reset-go", { role: "group", "aria-labelledby": "reset-ask" }, no,
        h("button.lop-btn.lop-btn--dark", { type: "button", onclick: () => { save.reset(); game.act("quality", { level: save.setting("quality") }); ask.replaceChildren(h("p.reset-ask", { tabindex: "-1" }, "All cleared. Fresh snow.")); ask.firstChild.focus(); ctx.say("All cleared."); } }, "Clear it all")));
    no.focus();
  };
  plain();

  view.el = h("div.backside", null,
    h("span.hole", { "aria-hidden": "true" }),
    h("header.backside-top", null, firstHeading("h2", "lop-title", view.label), closeButton(() => view.close())),
    punch("Sound", [[true, "On"], [false, "Off"]], !!save.setting("sound"), (v) => save.setting("sound", v), "M does the same."),
    punch("Motion", [["auto", "Auto"], ["reduced", "Calm"], ["full", "Full"]], save.setting("motion"), (v) => save.setting("motion", v), "Auto follows your device. Calm swaps movement for a fade."),
    punch("Picture quality", [["auto", "Auto"], ["lite", "Lite"], ["full", "Full"]], save.setting("quality"), (v) => { save.setting("quality", v); game.act("quality", { level: v }); }, "Lite is kinder to older devices."),
    punch("Knocks", [[true, "On"], [false, "Off"]], save.setting("buzz") !== false, (v) => save.setting("buzz", v), "Your phone or gamepad shakes on a hard landing."),
    punch("Mountain light", [["day", "Daylight"], ["dusk", "Dusk"], ["cycle", "Day cycle"]], s.lighting || "day",
      (mode) => game.act("lighting", { mode })),
    h("div.backside-end", null, ask));
  return view;
}
