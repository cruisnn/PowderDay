import { SOCIAL_PROOF as proof } from "../../shared/content.js";

// Seconds on one clock, including when the visitor reverses direction.
export const CUT = 3.20;
export const DURATION = 13.80;
export const clamp = n => Math.min(1, Math.max(0, n));
export function ease(s, a, b) {
  const x = clamp((s - a) / (b - a));
  return x * x * (3 - 2 * x);
}
const phases = [
  [2.95, "film"], [4.55, "pullback"], [11.45, "montage"],
  [12.60, "approach"], [DURATION, "summit"]
];

// First frame of each cut at 30 fps. Only five have recorded views
// (shared/content.js at ad38844). Keep account and film totals labelled.
export const REEL_CLIPS = [
  { frame: 0, id: "ig-lop2", label: "Austria Alps" },
  { frame: 34, id: "ig-37k", label: "Alpine Chute", views: "37.3K" },
  { frame: 64, id: "ig-25k", label: "Hakuba, Japan", views: "25.7K" },
  { frame: 98, id: "ig-23k", label: "Bakhmaro, Georgia", views: "23.3K" },
  { frame: 129, id: "ig-16k", label: "Mt. Yotei", views: "16.9K" },
  { frame: 156, id: "ig-lop1", label: "New fear unlocked", views: "4.5K" },
  { frame: 198, id: "reel-tour", label: "Hokkaido, Japan" },
  { frame: 232, id: "reel-laugh", label: "Niseko Crew" }
];

export function frameAt(t) {
  const s = clamp(t) * DURATION;
  const phase = phases.find(([end]) => s < end)?.[1] ?? "home";
  const reel = Math.min(8.76, Math.max(0, s - CUT));
  return {
    phase, s, reel, clip: REEL_CLIPS.findLast(c => c.frame <= reel * 30 + 1e-8),
    pull: ease(s, CUT, 4.12), exit: ease(s, 4.18, 5.05),
    dive: ease(reel, 5.95, 6.56) * (1 - ease(reel, 6.56, 6.95)),
    mountain: ease(s, 11.45, 13.35), expand: ease(s, 12.15, 13.25),
    home: ease(s, 13.15, DURATION)
  };
}

// Names are omitted. Keep the account figures separate from individual clips.
export const CUES = [
  { at: 0, number: proof.since, caption: "Sharing snow since", message: "Skier credited · Filmer credited" },
  { at: 1.72, number: proof.topReelViews, caption: "Views on one pinned reel", message: "Booked a spontaneous March trip to Niseko!" },
  { at: 3.45, number: proof.followers, caption: "Instagram followers" },
  { at: 4.77, number: proof.posts, caption: "Posts shared", message: "New fear unlocked - still laughing" },
  { at: 6.10, number: proof.replyThreads, caption: "Comment threads answered", message: "Still around Niseko this week? Would love to link up for a ski." }
];
