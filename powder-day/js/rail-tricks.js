// One contact with a rail or box. Positive pressure loads the leading
// end. Hold that physical end under the rider through a butter pivot.
import { clamp } from "./land.js";

export const SIDEWAYS = .65;
const CROSS = Math.PI / 2;
const parallel = kind => kind === "50-50" || kind === "nosepress" || kind === "tailpress";

export function createRailTricks(k) {
  let entry, startSwitch, across, current, held, first, second, dir;
  let winding, pivot, butter, loaded;
  function reset() {
    current = first = second = across = "";
    dir = held = winding = pivot = butter = loaded = 0;
    k.railLoad = k.railDir = 0;
    k.railSwitch = false;
    k.slideKind = "";
  }
  function start(approach) {
    reset();
    entry = approach;
    startSwitch = k.railSwitch = k.sw;
  }
  function ride(dt, steer, pressure, over) {
    const press = Math.abs(pressure) >= .25 ? Math.sign(pressure) : 0;
    // A short turn sets the rider across the steel. Keep steering with
    // the butter control held to pivot through to the opposite stance.
    if (butter && (!press || press!==loaded)) {
      // The completed rotation stays on the scorecard. Releasing
      // the pressure gives steering back for the rest of the rail.
      loaded = butter = winding = 0;
      k.railSwitch = k.sw;
    }
    if (!pivot && !butter) {
      k.spin = clamp(k.spin + steer * 5.2 * dt,-CROSS,CROSS);
      winding = press && steer * k.spin > 1.1 && Math.abs(k.spin) === CROSS
        ? winding + dt : 0;
      if (winding >= .12) {
        pivot = Math.sign(k.spin);
        loaded = press;
      }
    }
    if (pivot) {
      k.spin += pivot * dt * 8;
      if (Math.abs(k.spin) >= Math.PI) {
        k.spin = 0;
        k.sw = !k.sw;
        butter = loaded;
        pivot = 0;
      }
    }
    const end = loaded || press || over;
    const side = Math.abs(k.spin) >= SIDEWAYS;
    if (side && !across) {
      dir = Math.sign(k.spin);
      // Toe or heel side comes from the approach, not the turn.
      // A straight run-in has no frontside/backside prefix.
      k.railDir = k.sw ? entry : -entry;
      across = entry * dir < 0 ? "lipslide" : k.ride==="board" ? "boardslide" : "rail_slide";
    } else if (across && Math.abs(k.spin)<.3) {
      entry = 0;
      across = "";
    }
    const kind = butter ? (butter>0 ? "nosebutter" : "tailbutter")
      : !side ? (end>0 ? "nosepress" : end<0 ? "tailpress" : "50-50")
      : press || pivot ? (end>0 ? "noseslide" : "tailslide")
      : over ? (over>0 ? "noseblunt" : "blunt") : across;
    k.slideKind = kind;
    const target = end * ((loaded ? startSwitch : k.sw) ? -1 : 1);
    k.railLoad += clamp(target-k.railLoad,-dt*10,dt*10);

    // Passing through a straight press on the way to a slide is one
    // trick. Count a transfer only after two distinct, settled contacts.
    if (kind!==current) { current=kind; held=0; }
    const settled = side ? Math.abs(k.spin)>=.95 : Math.abs(k.spin)<=.32;
    held = settled ? held+dt : 0;
    if (butter) { first=kind; second=""; }
    else if (kind!=="50-50" && held>=(end ? .115 : .18)) {
      if (!first) first=kind;
      else if (end && kind!==first && !second && !first.endsWith("butter")) second=kind;
    }
  }
  function result() {
    const slideKind = first || (across && Math.abs(k.spin)>1 ? across : "50-50");
    return {slideKind,swap:second,dir:k.railDir,sw:startSwitch,side:!parallel(slideKind) || !!second && !parallel(second)};
  }
  return { start, ride, result, reset, get turnIn() { return across ? dir : 0; }, get onEnd() { return !!(pivot || butter); } };
}
