import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { pin, snowCap } from "../parts/things.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

export function boardPanel(ctx) {
  const { content } = ctx, view = { label: "The noticeboard" };
  view.el = h("div.board", null,
    snowCap("board", { w: 900, depth: 17, sag: 12 }),
    h("header.panel-top", null, firstHeading("h2", "lop-title", "Noticeboard"), closeButton(() => view.close())),
    h("div.board-pins", null,
      h("section.bill", { "aria-labelledby": "controls" }, pin(),
        h("h3.bill-head", { id: "controls" }, "How to ski"),
        h("ul.bill-rules", null,
          h("li", null, "Steer with the left and right arrows or A and D. Hold the down arrow or S to brake."),
          h("li", null, "On a touchscreen, drag to steer or use the arrows. Hold Brake to slow down."),
          h("li", null, "Use the pause button, P or Escape to take a break."))),
      h("section.bill.bill--rope", { "aria-label": "Beyond the ropes" }, h("span.rope", { "aria-hidden": "true" }), symbol("gate"),
        h("p", null, content.BEYOND_THE_ROPES),
        h("button.lop-link.linkish", { type: "button", "aria-haspopup": "dialog", onclick: () => ctx.open("training") }, "Training and forecasts")),
      h("p.sign-off", null, content.SIGN_OFF)));
  return view;
}
