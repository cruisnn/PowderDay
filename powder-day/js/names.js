// What a trick is called, on skis and on a board: in the air, on steel and pressed on the snow.
import { moveFor } from "./moves.js";

const cap = (s) => s[0].toUpperCase() + s.slice(1);
// a grab is named by the way you were pushing when your hand went down
export const GRABS = {
  ski: { none: "Safety", left: "Mute", right: "Japan", up: "Nose", down: "Tail" },
  board: { none: "Tweaked Indy", left: "Melon", right: "Stalefish", up: "Nose", down: "Method", weddle: "Weddle", tailfish: "Tailfish" }
};
// and the other one that hand can reach from there, with the press key held down as well
export const TWEAKS = {
  ski: { none: "Octograb", left: "Screamin' Seamen", right: "Dub Japan", up: "Truck Driver", down: "Blunt" },
  board: { none: "Nuclear", left: "Japan Air", right: "Roast Beef", up: "Crail", down: "Tail" }
};
const ENDS = {
  nosepress: "Nosepress", tailpress: "Tailpress", noseslide: "Noseslide", tailslide: "Tailslide",
  nosebutter: "Nose Butter 180", tailbutter: "Tail Butter 180"
};
export const SLIDES = { ...ENDS, "50-50": "50-50", boardslide: "Boardslide", rail_slide: "Rail slide", lipslide: "Lipslide", blunt: "Bluntslide", noseblunt: "Noseblunt" };
const SHORT = { ...ENDS, "50-50": "50-50", boardslide: "Board", rail_slide: "Rail", lipslide: "Lip", blunt: "Blunt", noseblunt: "Noseblunt" };
const AXIS = { flat: "Flat", cork: "Cork", rodeo: "Rodeo", misty: "Misty" };
const TIMES = ["", "", "Double ", "Triple ", "Quad ", "Five times "];
// Turning to the rider's left is frontside for a regular rider and backside for a goofy one
const side = (left, goofy) => left !== !!goofy ? "frontside " : "backside ";
export const grabName = (t, ride = "ski") => t.grab ? (t.alt ? TWEAKS : GRABS)[ride][t.grab === true ? t.hold || "none" : t.grab] || "" : "";

// The slide and the landing each describe the same pair of grinds.
export function changedGrind(t) {
  const first = t.kind === "slide" ? t.slideKind : t.grind;
  return !t.fell && !!SLIDES[first] && !!SLIDES[t.swap] && first !== t.swap;
}

// Only a completed landing can claim the selected name and its bonus.
// On steel the rider starts sideways or straight, so count the actual exit.
export function landedMove(t, ride = t.ride) {
  if (t.fell || !t.move || t.kind !== "air") return null;
  const m = moveFor(ride, t.move, t.poles);
  if (m.id !== t.move || Math.abs(t.half || 0) < m.half) return null;
  if (t.out && !SLIDES[t.grind]) return null;
  if (m.flip && (t.flip || 0) * Math.sign(m.flip) < Math.abs(m.flip)) return null;
  if (m.axis && t.axis && t.axis !== m.axis) return null;
  return m;
}

function grindName(t, first) {
  return changedGrind(t) ? SHORT[first] + " to " + SHORT[t.swap] : SLIDES[first];
}

// Head over heels, with or without a turn in it. A flip with a turn is off its axis, and which axis it is gives it its name
function flipName(t, board, goofy) {
  const n = Math.abs(t.flip), deg = Math.abs(t.half || 0) * 180, fwd = t.flip > 0, odd = deg % 360 !== 0;
  if (!deg) return (TIMES[n] || "") + (board && fwd && t.nollie ? "Tamedog" : board && !fwd && t.tail ? "Wildcat" : fwd ? "Frontflip" : "Backflip");
  if (deg === 180) return (TIMES[n] || "") + (fwd ? "Frontflip" : "Backflip") + " 180";
  let axis;
  if (n > 1 && !fwd) axis = "Cork";
  else if (board) axis = fwd ? "Misty" : !odd ? "Cork" : (t.half > 0) !== !!goofy ? "Underflip" : "Rodeo";
  else axis = fwd ? (odd ? "Misty" : "Bio") : odd ? "Rodeo" : deg === 360 ? "Flatspin" : "Cork";
  return (TIMES[n] || "") + axis + " " + deg;
}
// t: { half (half turns, + to the rider's left), flip (whole turns head over heels, + forwards), grab ("", true or a way), hold, sw,
//   alt (the other grab), nollie, tail (popped off the tail press), shifty, out (came off steel), turned (degrees, out of a slide) }
export function airName(t, ride = t.ride || "ski", goofy = false) {
  const board = ride === "board", grab = grabName(t, ride), deg = Math.abs(t.half || 0) * 180, tame = board && t.nollie && t.flip > 0 && !deg;
  const move = landedMove(t, ride), prefix = t.sw ? "Switch " : "";
  if (t.out && SLIDES[t.grind] && (t.flip || t.turned >= 180 || move)) {
    const accent = move && move.group !== "Rail" ? move.label.replace(/ \d+$/, "") : "";
    const flip = t.flip ? (t.flip < 0 ? "Backflip" : "Frontflip") : "";
    return [t.sw ? "SW" : "", grindName(t, t.grind), accent || flip || t.exitWay, t.turned || "", "out", accent ? "" : grab].filter(Boolean).join(" ");
  }
  if (move) {
    // Some menu labels already carry a rotation. Say the landed angle once.
    if (move.axis === "flat" && deg === 540) return prefix + move.label + (grab ? " " + grab : "");
    const title = move.label.replace(/^Switch /, "").replace(/ \d+$/, "");
    const extra = grab && !move.hold && !t.loose ? " " + grab : "";
    return prefix + title + (deg ? " " + deg : "") + extra;
  }
  if (!t.out && deg && AXIS[t.axis] && (t.flip || t.axis === "cork" || t.axis === "flat")) {
    return prefix + (TIMES[Math.abs(t.flip)] || "") + AXIS[t.axis] + " " + deg + (grab ? " " + grab : "");
  }
  // skiers do not say which way round a nollie or a spin off a rail went
  const way = !deg ? "" : board ? side(t.half > 0, goofy) : t.nollie || t.out ? "" : t.half > 0 ? "left " : "right ";
  let s;
  if (t.flip) s = flipName(t, board, goofy) + (t.out ? " out" : "");
  else if (t.out) s = t.turned >= 180 ? t.turned + " out" : grab ? "" : "Pop out" + (Math.abs(t.half || 0) % 2 ? " to switch" : "");
  else if (deg) s = way + deg;
  else if (t.shifty) s = "Shifty";
  else s = grab || t.nollie ? "" : "straight air";
  if (grab) s = s ? s + " " + grab : grab + (t.out ? " out" : t.nollie ? "" : " grab");
  return cap([t.sw ? "switch" : "", t.nollie && !tame ? (t.sw ? "nollie" : "Nollie") : "", s].filter(Boolean).join(" "));
}
// t: { slideKind, dir (+ turned to the rider's left), side, sw }
export function slideName(t, ride = "ski", goofy = false) {
  const board = ride === "board", kind = t.slideKind || (t.side ? (board ? "boardslide" : "rail_slide") : "50-50");
  if (changedGrind(t)) return (t.sw ? "Switch " : "") + grindName(t, kind);
  const way = board && t.dir && !kind.endsWith("butter") ? side(t.dir > 0, goofy) : "";
  return cap((t.sw ? "switch " : "") + way + (SLIDES[kind] || "Rail slide"));
}
// t: { nose, half, sw }
export const butterName = (t) => (t.sw ? "Switch " : "") + (t.nose ? "Nose" : "Tail") + " Butter" + (t.half ? " " + Math.abs(t.half) * 180 : "");
export const nameOf = (t, ride, goofy) => t.kind === "slide" ? slideName(t, ride, goofy) : t.kind === "butter" ? butterName(t) : airName(t, ride, goofy);

// Keep the scoring key independent of the way the rider rode out.
export function landingName(landing) {
  return landing === "save" ? "Pivot save" : landing === "carve" ? "On edge" : "";
}
