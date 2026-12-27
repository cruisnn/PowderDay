// The hut beside the gate loads the five stations on demand.
import { h } from "../parts/dom.js";
import { snowCap, stampSlots } from "../parts/things.js";

export function hutView(ctx) {
  const { game, content, safety, save } = ctx;
  const host = h("div.hut");
  const el = h("section", { "aria-label": "The hut by the gate" }, host);
  let gate = null, dead = false, wantFocus = false;
  const leave = () => { if (!dead && game.state.phase === "gate") game.act("leaveGate"); };

  const standIn = () => {
    const back = h("button.lop-btn", { type: "button", onclick: leave }, "Back to the signs");
    host.replaceChildren(h("div.notice.hut-stand-in", null, snowCap("hut"),
      h("h1.lop-title", { tabindex: "-1" }, "The hut couldn’t load"),
      h("p.lop-body", null, "Check your connection and reload the game to try again."),
      stampSlots(save).el,
      h("p.lop-fine", null, safety.HONEST.game), back));
    if (wantFocus) host.querySelector("h1").focus({ preventScroll: true });
  };
  const focusIn = () => {
    if (!host.firstElementChild || host.contains(document.activeElement)) return;
    const to = host.querySelector("[data-first], h1, h2, button, a[href]");
    if (to) { if (!to.matches("button, a[href]") && !to.hasAttribute("tabindex")) to.tabIndex = -1; to.focus({ preventScroll: true }); }
  };

  import("../gate/gate.js").then((m) => {
    if (dead) return;
    gate = m.mountGateCheck(host, { safety, content, save, reduced: ctx.calm(), onClose: ({ unlocked } = {}) => { gate = null; if (unlocked) ctx.say(safety.HONEST.done); leave(); } });
    if (wantFocus) focusIn();
  }).catch((e) => { console.warn("The gate check did not load: " + (e && e.message)); if (!dead) standIn(); });

  return {
    el, leaves: 200, hello: "The hut by the gate. " + save.stampCount() + " of 5 stamps.",
    focus() { wantFocus = true; focusIn(); },
    destroy() { dead = true; const g = gate; gate = null; if (g && g.close) g.close(); }
  };
}
