// What a trick is called, on skis and on a board: in the air, on steel and pressed on the snow.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// a grab is named by the way you were pushing when your hand went down
export const GRABS = {
  ski: { none: "Safety", left: "Mute", right: "Japan", up: "Nose", down: "Tail" },
  board: { none: "Indy", left: "Melon", right: "Stalefish", up: "Nose", down: "Method" }
};
// and the other one that hand can reach from there, with the press key held down as well
export const TWEAKS = {
  ski: { none: "Octograb", left: "Screamin' Seamen", right: "Dub Japan", up: "Truck Driver", down: "Blunt" },
  board: { none: "Nuclear", left: "Japan Air", right: "Roastbeef", up: "Crail", down: "Tail" }
};
export const SLIDES = { "50-50": "50-50", boardslide: "Boardslide", rail_slide: "Rail slide", lipslide: "Lipslide", blunt: "Bluntslide", noseblunt: "Noseblunt" };
const TIMES = ["", "", "Double ", "Triple ", "Quad ", "Five times "];
// Turning to the rider's left is frontside for a regular rider and backside for a goofy one
const side = (left, goofy) => left !== !!goofy ? "frontside " : "backside ";
export const grabName = (t, ride = "ski") => t.grab ? (t.alt ? TWEAKS : GRABS)[ride][t.grab === true ? t.hold || "none" : t.grab] || "" : "";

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
export function airName(t, ride = "ski", goofy = false) {
  const board = ride === "board", grab = grabName(t, ride), deg = Math.abs(t.half || 0) * 180, tame = board && t.nollie && t.flip > 0 && !deg;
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
  const way = t.dir && kind !== "50-50" && (board || kind === "blunt" || kind === "noseblunt") ? side(t.dir > 0, goofy) : "";
  return cap((t.sw ? "switch " : "") + way + (SLIDES[kind] || "Rail slide"));
}
// t: { nose, half, sw }
export const butterName = (t) => (t.sw ? "Switch " : "") + (t.nose ? "Nose" : "Tail") + " Butter" + (t.half ? " " + Math.abs(t.half) * 180 : "");
export const nameOf = (t, ride, goofy) => t.kind === "slide" ? slideName(t, ride, goofy) : t.kind === "butter" ? butterName(t) : airName(t, ride, goofy);
