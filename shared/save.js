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
  poles: "standard", specialCape: "none", streamer: "none", edgeLight: "none", headlamp: "none"
};

const blank = () => ({
  v: 1,
  glasses: [],                                   // resort ids the visitor says they have skied
  customResorts: [],                             // visitor-added resorts: { id, name, where, region, high, createdAt }
  resortStories: {},                             // resort id -> { text, season, updatedAt }
  profile: { name: "", handle: "" },             // optional rider name and @handle for story cards and town square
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

function sanitizeCustomResort(item) {
  if (!item || typeof item !== "object") return null;
  const id = String(item.id || "").trim();
  const name = String(item.name || "").trim().slice(0, 48);
  if (!id || !name) return null;
  const where = String(item.where || "").trim().slice(0, 60);
  const region = ["japan", "namerica", "europe", "ausnz", "other"].includes(item.region) ? item.region : "other";
  const highNum = Number(item.high);
  const high = Number.isFinite(highNum) && highNum > 0 && highNum < 9000 ? Math.round(highNum) : null;
  const createdAt = Number(item.createdAt) || Date.now();
  return { id, name, where: where || "Custom mountain", region, high, createdAt };
}

function sanitizeResortStories(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, entry] of Object.entries(raw)) {
    if (!id || id === "__proto__" || id === "constructor" || id === "prototype") continue;
    if (!entry || typeof entry !== "object") continue;
    const text = String(entry.text || "").trim().slice(0, 600);
    const season = String(entry.season || "").trim().slice(0, 32);
    if (!text && !season) continue;
    out[id] = { text, season, updatedAt: Number(entry.updatedAt) || Date.now() };
  }
  return out;
}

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
        const customResorts = Array.isArray(got.customResorts) ? got.customResorts.map(sanitizeCustomResort).filter(Boolean) : [];
        const resortStories = sanitizeResortStories(got.resortStories);
        const profile = {
          name: String(got.profile?.name || "").trim().slice(0, 48),
          handle: String(got.profile?.handle || "").trim().slice(0, 36)
        };
        data = {
          ...base,
          ...got,
          customResorts,
          resortStories,
          profile,
          stamps: { ...base.stamps, ...got.stamps },
          settings: { ...base.settings, ...got.settings },
          runs: { ...got.runs },
          splits: { ...got.splits },
          goals: { ...got.goals },
          seen: { ...got.seen },
          rider: { ...base.rider, ...got.rider }
        };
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

    customResorts: () => data.customResorts.slice(),
    addCustomResort({ name, where = "", region = "other", high = null, story = "", season = "" } = {}) {
      const cleanName = String(name || "").trim().slice(0, 48);
      if (!cleanName) return null;
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "peak";
      const id = "custom-" + slug + "-" + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36);
      const item = sanitizeCustomResort({ id, name: cleanName, where, region, high, createdAt: Date.now() });
      if (!item) return null;
      data.customResorts.push(item);
      if (!data.glasses.includes(item.id)) data.glasses.push(item.id);
      const cleanStory = String(story || "").trim().slice(0, 600);
      const cleanSeason = String(season || "").trim().slice(0, 32);
      if (cleanStory || cleanSeason) {
        data.resortStories[item.id] = { text: cleanStory, season: cleanSeason, updatedAt: Date.now() };
      }
      write("glasses");
      return item;
    },
    removeCustomResort(id) {
      const prev = data.customResorts.length;
      data.customResorts = data.customResorts.filter((r) => r.id !== id);
      const gi = data.glasses.indexOf(id);
      if (gi >= 0) data.glasses.splice(gi, 1);
      delete data.resortStories[id];
      if (data.customResorts.length !== prev || gi >= 0) write("glasses");
      return data.customResorts.length !== prev;
    },
    getResortStory: (id) => data.resortStories[id] || null,
    setResortStory(id, { text = "", season = "" } = {}) {
      if (!id) return null;
      const cleanText = String(text || "").trim().slice(0, 600);
      const cleanSeason = String(season || "").trim().slice(0, 32);
      if (!cleanText && !cleanSeason) {
        delete data.resortStories[id];
        write("stories");
        return null;
      }
      data.resortStories[id] = { text: cleanText, season: cleanSeason, updatedAt: Date.now() };
      write("stories");
      return data.resortStories[id];
    },
    getProfile: () => ({ ...data.profile }),
    setProfile({ name, handle } = {}) {
      if (name !== undefined) data.profile.name = String(name || "").trim().slice(0, 48);
      if (handle !== undefined) data.profile.handle = String(handle || "").trim().slice(0, 36);
      write("profile");
      return { ...data.profile };
    },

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
