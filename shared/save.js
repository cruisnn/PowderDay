// What a visitor has done, kept in their own browser and nowhere else.
// Nothing here leaves the device. If storage is blocked (private windows), it lives in memory for the visit.
const KEY = "lop.powder-day.v1";
export const STAMP_IDS = ["kit", "forecast", "partner", "beacon", "rules"];
export const RUN_IDS = ["groomed", "park", "gate"];
// The visitor's rider. Every choice is free and none of them changes how fast or how well you ride.
export const RIDER = {
  ride: "ski", stance: "regular", jacket: "bluebird", pants: "night", helmet: "snow", deck: "night",
  // the second colour and the cut of the jacket, what is on the head and the hands, and what is painted on the skis or the board
  trim: "larch", pattern: "yoke", legs: "plain", fit: "easy", head: "helmet", lens: "bluebird", gloves: "night", boots: "snow", art: "plain", ink: "torii", pack: "none", skin: "3",
  helmetSticker: "none", helmetTopper: "none", eyewear: "goggles_cyl",
  jacketStyle: "shell", pantsStyle: "regular", scarf: "none", scarfColour: "torii", gloveStyle: "gloves",
  boardType: "allmtn", boardWidth: "standard", stanceWidth: "medium", bindingAngles: "duck15",
  skiType: "allmtn", skiWidth: "standard", deckGraphic: "lop_peaks", bindings: "night", bootStyle: "alpine",
  poles: "standard", specialCape: "none"
};

const blank = () => ({
  v: 1,
  glasses: [],                                   // resort ids the visitor says they have skied
  stamps: { kit: 0, forecast: 0, partner: 0, beacon: 0, rules: 0 }, // time earned in ms, 0 = not yet
  capeUnlocked: false,
  rides: 0,                                      // chairlift rides taken
  runs: {},                                      // run id -> { count, best (seconds), top (km/h), score }
  splits: {},                                    // run id -> [seconds at a quarter, a half and three quarters of the way down], from the best time
  goals: {},                                     // goal id -> when it was done
  seen: {},                                      // one-off hints already shown
  rider: { ...RIDER },                           // ride: ski | board, stance: regular | goofy, and an id for each part (content.js, KIT)
  settings: { motion: "auto", sound: true, quality: "auto", buzz: true } // motion: auto | reduced | full, quality: auto | lite | full
});

export function createSave(storage) {
  let store = storage;
  if (store === undefined) { try { store = window.localStorage; store.getItem(KEY); } catch (e) { store = null; } }
  let data = blank();
  try {
    const raw = store && store.getItem(KEY);
    if (raw) {
      const got = JSON.parse(raw);
      if (got && got.v === 1) {
        const base = blank();
        data = { ...base, ...got, stamps: { ...base.stamps, ...got.stamps }, settings: { ...base.settings, ...got.settings }, runs: { ...got.runs }, splits: { ...got.splits }, goals: { ...got.goals }, seen: { ...got.seen }, rider: { ...base.rider, ...got.rider } };
        if (Object.values(data.runs).some(r => r?.count > 0)) data.capeUnlocked = true;
        if (!Array.isArray(data.glasses)) data.glasses = [];
      }
    }
  } catch (e) { data = blank(); }

  const listeners = new Set();
  const write = (what) => {
    try { if (store) store.setItem(KEY, JSON.stringify(data)); } catch (e) { /* full or blocked: keep going in memory */ }
    for (const fn of [...listeners]) { try { fn(data, what); } catch (e) { console.error(e); } }
  };

  return {
    get data() { return data; },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    hasGlass: (id) => data.glasses.includes(id),
    toggleGlass(id) { const i = data.glasses.indexOf(id); if (i < 0) data.glasses.push(id); else data.glasses.splice(i, 1); write("glasses"); return i < 0; },

    hasStamp: (id) => !!data.stamps[id],
    stamp(id) { if (!STAMP_IDS.includes(id) || data.stamps[id]) return false; data.stamps[id] = Date.now(); write("stamps"); return true; },
    stampCount: () => STAMP_IDS.filter((id) => data.stamps[id]).length,
    gateUnlocked: () => STAMP_IDS.every((id) => data.stamps[id]),

    unlockCape() { if (!data.capeUnlocked) { data.capeUnlocked = true; write("cape"); } },
    ride() { data.rides++; write("rides"); },
    // score: out of 100 from the judges on the slopestyle course, points everywhere else. The best is kept beside the best time
    recordRun(run, { time, top, score }) {
      const r = data.runs[run] || { count: 0, best: 0, top: 0 };
      const first = r.count === 0, faster = first || time < r.best, judged = score !== undefined, higher = judged && !(score <= r.score);
      r.count++; if (faster) r.best = time; if (top > r.top) r.top = top; if (higher) r.score = score;
      data.capeUnlocked = true;
      data.runs[run] = r; write("runs");
      return judged ? { first, faster, higher } : { first, faster };
    },

    splits(run, list) { data.splits[run] = list; write("splits"); },
    goal(id) { if (data.goals[id]) return false; data.goals[id] = Date.now(); write("goals"); return true; },
    goalCount: () => Object.keys(data.goals).length,

    saw: (key) => !!data.seen[key],
    see(key) { if (!data.seen[key]) { data.seen[key] = 1; write("seen"); } },

    setting(key, value) { if (value === undefined) return data.settings[key]; data.settings[key] = value; write("settings"); return value; },

    rider(key, value) { if (value === undefined) return data.rider[key]; if (!(key in RIDER) || data.rider[key] === value) return value; data.rider[key] = value; write("rider"); return value; },

    reset() { const rider = data.rider; data = blank(); data.rider = rider; write("reset"); }   // progress goes, the rider you made stays
  };
}
