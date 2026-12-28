// First-person walk. Drag the view to look around, or turn with Q and E.
import { h, bin } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";

export function villageView(ctx) {
  const { game } = ctx, off = bin();
  const action = (text, onclick, icon, cls = "") => h("button", { type: "button", class: cls, onclick }, icon && symbol(icon), text);
  const go = place => () => game.act("place", { place });
  const scan = h("p.scan.lop-sign", { role: "status", hidden: true }, "Approach the scanner");
  const bubble = h("button.banter", { type: "button", hidden: true });
  const pad = (direction, label, icon) => {
    const button = action("", null, icon);
    button.setAttribute("aria-label", label);
    off.on(button, "pointerdown", e => {
      e.preventDefault(); button.setPointerCapture(e.pointerId);
      game.act("walk", { direction });
    });
    off.on(button, "lostpointercapture", () => game.act("walk", { direction: 0 }));
    return button;
  };
  const menu = h("div.town-tools", null,
    h("header.town-top", null,
      action("Town square", go("plaza"), null, "lop-sign"),
      action("Sky and snow", () => ctx.open("sky"), "forecast"),
      action("Settings", () => ctx.open("settings"), "dial")),
    h("div.walk-pad", null, pad(1, "Walk forward", "up"), pad(-1, "Walk back", "down")),
    h("footer.town-footer", null,
      h("p.walk-hint", null, ctx.root.dataset.touch === "yes" ? "Hold arrows to walk · Drag to look · Tap a rider" : "WASD or arrows to walk   ·   Drag or Q / E to look   ·   Click a rider"),
      h("nav.town-nav", { "aria-label": "Around the village" },
        action("Lodge window", go("shelf"), null, "window-go"),
        action("Chairlift", () => game.act("ride"), "chair", "lift-go"),
        action("Films", () => ctx.open("lodge")),
        action("Trail guide", go("story")),
        action("Noticeboard", () => ctx.open("board")))));
  const el = h("section.town", { "aria-label": "Town square" },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, "Town square"), menu, bubble, scan);
  let guests = [], drag = null, speaker = null;
  const greet = guest => guest && game.act("greet", { i: guest.i });
  off.on(bubble, "click", () => greet(speaker));
  off.add(game.on("visitors", data => {
    guests = data.guests; speaker = data.speaker;
    bubble.hidden = !speaker || menu.hidden;
    if (bubble.hidden) return;
    const words = speaker.name + " · " + speaker.words;
    if (bubble.textContent !== words) bubble.textContent = words;
    bubble.style.left = "clamp(7.6rem, " + 100 * speaker.left + "%, 100% - 7.6rem)";
    bubble.style.top = 100 * speaker.top + "%";
  }));
  off.on(el, "pointerdown", e => {
    if (e.target !== el || drag || menu.hidden) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
    el.setPointerCapture(e.pointerId);
  });
  off.on(el, "pointermove", e => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.hypot(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
    game.act("look", { dx: dx * 0.005, dy: dy * 0.003 });
  });
  off.on(el, "pointerup", e => {
    if (e.pointerId !== drag?.id) return;
    if (drag.moved < 7) {
      const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
      greet(guests.find(g => y >= g.top && y <= g.bottom && Math.abs(x - g.left) * innerWidth < Math.max(19, (g.bottom - g.top) * innerHeight * 0.24)));
    }
    drag = null;
  });
  off.on(el, "lostpointercapture", () => { drag = null; });

  // Unlock on a user gesture so proximity boarding can sound the same pass tone.
  let audio;
  const enable = () => {
    if (!window.AudioContext) return;
    audio ||= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  };
  off.on(el, "pointerdown", enable);
  off.on(window, "keydown", enable);
  off.add(game.on("scan", () => {
    scan.textContent = "Pass accepted"; scan.classList.add("accepted");
    if (!audio) return;
    const oscillator = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    oscillator.frequency.value = 1340;
    gain.gain.setValueAtTime(0.1, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(); oscillator.stop(t + 0.18);
  }));
  off.add(() => audio?.close());
  return {
    el, leaves: 180,
    arrived(place) {
      menu.hidden = place !== "plaza"; bubble.hidden = true; scan.hidden = place !== "chair";
    },
    focus: () => el.querySelector("[data-start]").focus({ preventScroll: true }),
    destroy: () => off.empty()
  };
}
