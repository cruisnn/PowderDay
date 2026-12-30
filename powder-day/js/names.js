// What a trick in the air is called, on skis and on a board.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// a grab is named by the way you were pushing when your hand went down
export const GRABS = {
  ski: { none: "Safety", left: "Mute", right: "Japan", up: "Nose", down: "Tail" },
  board: { none: "Indy", left: "Melon", right: "Stalefish", up: "Nose", down: "Method" }
};
const TIMES = ["", "", "Double ", "Triple ", "Quad ", "Five times "];
// t: { kind, half (half turns, + to the rider's left), flip (whole turns head over heels, + forwards), grab ("" or a way), sw }
export function airName(t, ride = "ski", goofy = false) {
  const board = ride === "board", grab = t.grab ? GRABS[ride][t.grab === true ? t.hold || "none" : t.grab] || "" : "", deg = Math.abs(t.half || 0) * 180, flips = Math.abs(t.flip || 0);
  const left = t.half > 0, way = !t.half ? "" : board ? (left !== goofy ? "frontside " : "backside ") : (left ? "left " : "right ");
  let s;
  if (flips && deg >= 360) s = (TIMES[flips] || "") + "cork " + deg;
  else if (flips) s = (TIMES[flips] || "") + (t.flip > 0 ? "frontflip" : "backflip") + (deg ? " " + deg : "");
  else if (deg) s = way + deg;
  else s = grab ? grab + " grab" : "straight air";
  if (grab && (flips || deg)) s += " " + grab;
  return cap((t.sw ? "switch " : "") + s.toLowerCase().replace(grab.toLowerCase(), grab));
}
