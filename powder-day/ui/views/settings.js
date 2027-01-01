// 7.5 Pause and settings. The back of the lift ticket: you choose by punching a hole.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

let group = 0;
export function punch(legend, options, value, onpick, note) {
  const name = "punch-" + (++group);
  return h("fieldset.punch", null, h("legend", null, legend),
    h("div.punch-row", { class: options.length === 2 ? "is-two" : "" }, options.map(([v, text]) =>
      h("label.punch-opt", null, h("input", { type: "radio", name, value: v, checked: v === value, onchange: () => onpick(v) }), h("span.punch-hole", { "aria-hidden": "true" }), h("span", null, text)))),
    note ? h("p.lop-fine.punch-note", null, note) : null);
}

export function settingsPanel(ctx, { paused } = {}) {
  const { game, save } = ctx, s = game.state;
  const view = { label: paused ? "Paused" : "Settings", small: true };
  const resume = () => (paused ? game.act("pause", { on: false }) : view.close());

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

  const canLeave = paused; // from a run or from the chair
  view.el = h("div.backside", null,
    h("span.hole", { "aria-hidden": "true" }),
    h("header.backside-top", null, firstHeading("h2", "lop-title", paused ? "Paused" : "Settings"), paused ? null : closeButton(() => view.close())),
    paused ? h("button.lop-btn.backside-resume", { type: "button", onclick: resume }, symbol("play"), "Resume") : null,
    paused && s.phase === "run" ? h("button.lop-btn.lop-btn--dark.backside-again", { type: "button", onclick: () => game.act("again") }, symbol("again"), "Start this run again") : null,
    paused && (s.phase === "run" || s.phase === "lift") ? h("button.lop-btn.lop-btn--quiet.backside-summit", { type: "button", onclick: () => game.act("summit") }, "Choose Another Run (Summit)") : null,
    paused && s.phase === "run" && ctx.root.dataset.touch !== "yes" ? h("p.lop-fine.punch-note", null,
      "A and D steer, W tucks, S brakes. Space jumps and grabs. Q and E butter on the nose and the tail. R starts again, F freezes the picture. ",
      "Scroll to pick a grab. K opens tricks. Cycle with [ and ] or Shift + scroll. T arms, cancels or performs a trick.",
      game.S?.kit?.ride === "board" ? " B releases or fastens your back foot." : "") : null,
    punch("Sound", [[true, "On"], [false, "Off"]], !!save.setting("sound"), (v) => save.setting("sound", v), "M does the same."),
    punch("Motion", [["auto", "Auto"], ["reduced", "Calm"], ["full", "Full"]], save.setting("motion"), (v) => save.setting("motion", v), "Auto follows your device. Calm swaps movement for a fade."),
    punch("Picture quality", [["auto", "Auto"], ["lite", "Lite"], ["full", "Full"]], save.setting("quality"), (v) => { save.setting("quality", v); game.act("quality", { level: v }); }, "Lite is kinder to older devices."),
    paused ? null : punch("Knocks", [[true, "On"], [false, "Off"]], save.setting("buzz") !== false, (v) => save.setting("buzz", v), "Your phone or gamepad shakes on a hard landing."),
    punch("Mountain light", [["day", "Daylight"], ["dusk", "Dusk"], ["cycle", "Day cycle"]], s.lighting || "day",
      (mode) => game.act("lighting", { mode })),
    h("a.lop-link", { href: "./" }, "Back to Love of Powder"),
    h("div.backside-end", null,
      canLeave ? h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => game.act("home") }, "Back to the village") : null, ask));
  return view;
}
