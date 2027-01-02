// Seconds on one pure clock in both directions.
// Blaize's powder turn rushes to a snow-white flash at CUT, the 3D kinetic hype corridor
// rolls through 4 community stat chapters, and the bright alpine home unlocks on arrival.
export const CUT = 3.25;
export const REEL = 5.05;
export const DURATION = 10;
export const clamp = n => Math.min(1, Math.max(0, n));
const ease = n => n * n * (3 - 2 * n);
const range = (s, a, b) => clamp((s - a) / (b - a));
const phases = [[2.95, "film"], [3.62, "rush"], [8.2, "flight"], [9.42, "arrive"], [DURATION, "settle"]];

export function frameAt(t) {
  const s = clamp(t) * DURATION;
  const phase = phases.find(([end]) => s < end)?.[1] ?? "home";
  const away = 1 - range(s, 8.2, 9.42);
  return {
    phase, s,
    // One picture track at a time. They swap invisibly while the spray flash is pure white.
    film: s < CUT,
    reel: Math.min(REEL, Math.max(0, s - CUT)),
    flying: s >= 3.15 && s < 9.0,
    flightFade: s < 8.2 ? 1 : 1 - ease(range(s, 8.2, 8.92)),
    push: range(s, 2.55, CUT) ** 2,
    bloom: s < CUT ? ease(range(s, 2.95, 3.22)) : 0,
    shutter: range(s, CUT, 3.62) ** 1.8,
    veil: s >= CUT && s < 3.62 ? 1 - range(s, 3.4, 3.62) : 0,
    // 3D horizon unlock: the bright editorial home glides forward cleanly from subtle depth.
    arrive: 1 - away ** 2.2,
    mast: ease(range(s, 9.05, 9.42)),
    home: ease(range(s, 9.42, DURATION))
  };
}

// Verified Love of Powder + Blaize Kelly public numbers (checked Dec 2026 - Jan 2027).
// Framed community-first per Cruise's hype edit direction.
export const CUES = [
  {
    at: 0.2,
    value: "1,000,000+",
    label: "COMMUNITY VIEWS",
    pill: "@loveofpowder · Viral Powder",
    sub: "You guys went viral, not us · Across IG reels and Hokkaido films",
    panel: "creators",
    cta: "Explore Creators"
  },
  {
    at: 1.35,
    value: "21,065",
    label: "POWDER LOVERS",
    pill: "@loveofpowder · Global Community",
    sub: "Every skier credited · Every deep turn shared",
    panel: "shelf",
    cta: "Open Trophies"
  },
  {
    at: 2.5,
    value: "2,749",
    label: "MOMENTS SHARED",
    pill: "@loveofpowder · Since 2018",
    sub: "Eight winters of real snow, real bails and real people",
    panel: "story",
    cta: "Read Our Story"
  },
  {
    at: 3.65,
    value: "50+",
    label: "RESORTS WORLDWIDE",
    pill: "Founder's Journey · Marlene Kelly",
    sub: "Right there with you in the deep · Hokkaido to the Alps",
    panel: "board",
    cta: "Contact Us"
  }
];
