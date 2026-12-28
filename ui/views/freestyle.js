import { h, num, liveText } from "../parts/dom.js";

export function parkTicket(ctx, el, ticket, off, shout) {
  const { game } = ctx, k = game.skier, line = k.park;
  const points = h("b"), aim = h("span"), status = h("p.park-status.lop-num", null, points, aim);
  ticket.querySelector(".pass-run").after(status);
  const setPoints = liveText(points), setAim = liveText(aim);
  const spin = h("button.tab.spin", { type: "button", onclick: call }, h("b"), h("span"));
  const label = liveText(spin.firstChild), help = liveText(spin.lastChild);
  const grab = h("button.tab.grab", { type: "button", onclick: hold }, ctx.root.dataset.touch === "yes" ? "Grab" : "Grab · G");
  el.append(spin, grab);
  function hold() {
    game.act("grab");
    paint();
  }

  function paint() {
    const f = line.target;
    setPoints(num(line.points) + " pts" + (line.chain > 1 ? " · ×" + Math.min(3, line.chain) : ""));
    spin.hidden = grab.hidden = !f;
    grab.setAttribute("aria-pressed", line.grab);
    if (!f) {
      setAim(k.z < 500 ? "Last rail ahead" : "Park complete");
      status.hidden = k.z > 550;
      return;
    }
    const dx = f.x - k.x, m = Math.max(0, Math.round(f.z - k.z));
    const cue = Math.abs(dx) < f.W / 2 ? "On line" : dx > 0 ? "← Left" : "Right →";
    setAim(line.flying ? "In the air" : cue + " · " + m + " m");
    const touch = ctx.root.dataset.touch === "yes";
    label(line.call ? line.call * 360 + "° set" : "Spin");
    help(line.flying ? "In the air" : (touch ? "Tap" : "Space") + (line.call === 2 ? " to clear" : " for " + (line.call + 1) * 360 + "°"));
    spin.setAttribute("aria-disabled", String(line.flying));
  }

  function call() {
    if (game.state.paused || game.state.phase !== "run" || !line.target || line.flying) return;
    if (k.air || k.stun > 0) return;
    game.act("spin");
    paint();
    ctx.say(line.call ? line.call * 360 + " degrees set for the next kicker." : "Spin cancelled.");
  }
  function key(e) {
    if (!["KeyG", "Space"].includes(e.code) || e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey ||
        e.target.closest?.("input, textarea, select, dialog") || (e.code === "Space" && e.target.closest?.("button")) || game.state.paused || !line.target) return;
    e.preventDefault();
    if (e.code === "KeyG") hold(); else call();
  }
  addEventListener("keydown", key);
  off.push(() => removeEventListener("keydown", key));
  off.push(game.on("hud", paint));
  off.push(game.on("trick", ({ name, points, multiplier }) => {
    const text = name + (multiplier > 1 ? " ×" + multiplier : "") + (points ? " · +" + num(points) : "");
    shout(text); ctx.say(text);
  }));
  paint();
}

export function parkScore(r) {
  return h("div.park-score", null,
    h("strong.lop-num", null, num(r.points) + " park points · Best " + num(r.best)),
    h("p.lop-fine", null, r.landed + " spins landed · " + r.slides + " slides · Best chain " + r.longest));
}
