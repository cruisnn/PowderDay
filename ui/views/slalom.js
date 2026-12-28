import { h, clock } from "../parts/dom.js";
import { torn } from "../parts/things.js";
import { sign } from "../parts/signs.js";
import { COUNT, today } from "../../js/slalom.js";

const score = r => r.hits + "/" + COUNT + " · " + clock(r.time);

export function raceSign({ game, save }) {
  const best = save.data.slalom;
  return sign({ id: "slalom", name: "Daily slalom", tone: "blue", dir: "left",
    sub: best?.day === today() ? "Best " + score(best) : COUNT + " gates · New course daily",
    onclick: () => game.act("slalom") });
}

export function raceTicket(ctx, paper, off) {
  const race = ctx.game.S.slalom, k = ctx.game.skier;
  const label = h("b"), aim = h("span");
  const strip = h("div.race-strip.lop-num", null, label, aim);
  paper.append(strip);
  let last = 0, until = 0;
  const paint = () => {
    if (race.passed !== last) {
      last = race.passed; until = k.t + 1.2;
      const word = race.hit ? "Clean · " + race.streak + " in a row" : "Missed gate " + last;
      label.textContent = word;
      ctx.say(word + ". " + race.hits + " of " + COUNT + " gates.");
    }
    const gate = race.gates[race.passed];
    if (k.t >= until) label.textContent = race.hits + "/" + COUNT + " gates · " + clock(k.t);
    if (!gate) { aim.textContent = "To the finish"; return; }
    const dx = gate.x - k.x;
    const move = Math.abs(dx) <= gate.half ? "On line" : dx > 0 ? "← Left" : "Right →";
    aim.textContent = move + " · " + Math.max(0, Math.round(gate.z - k.z)) + " m";
  };
  paint();
  off.push(ctx.game.on("hud", paint));
}

export function raceResult(ctx, r, again, home) {
  const title = r.hits === COUNT ? "Perfect line" : r.better ? "Daily best" : "Daily slalom";
  ctx.say(title + ". " + r.hits + " of " + COUNT + " gates. " + r.longest + " in a row.");
  return h("div.stubend", null, h("div.stubend-paper", null, torn("race"),
    h("h1.stubend-run.lop-sign", { tabindex: "-1", "data-start": true }, title),
    h("p.stubend-time.lop-num", null, r.hits + "/" + COUNT),
    h("p.stubend-mark", null, "Gates · " + r.longest + " in a row · " + clock(r.time)),
    h("p.lop-fine", null, r.day + " UTC · Best " + score(r.best)),
    h("p.lop-fine", null, "Most gates wins. Time breaks a tie."),
    h("div.stubend-go", null,
      h("button.lop-btn", { type: "button", onclick: () => ctx.game.act("slalom") }, "Race again"),
      again, home)));
}
