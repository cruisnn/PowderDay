import { SOCIAL_PROOF as proof } from "../../shared/content.js";

// Seconds on the same clock in both directions. The white doors overlap the cut.
export const CUT = 4.35;
export const DURATION = 10.54;
export const clamp = n => Math.min(1, Math.max(0, n));
const ease = n => n * n * (3 - 2 * n);
const range = (s, a, b) => clamp((s - a) / (b - a));
const phases = [
  [3.45, "film"], [3.97, "wordmark"], [CUT, "logo"], [4.83, "opening"],
  [9.10, "montage"], [9.45, "closing"], [9.84, "lock"], [DURATION, "reveal"]
];

export function frameAt(t) {
  const s = clamp(t) * DURATION;
  const phase = phases.find(([end]) => s < end)?.[1] ?? "home";
  return {
    phase, s, film: 1 - ease(range(s, 3.19, 3.45)), ink: ease(range(s, 3.49, 3.97)),
    reel: s - CUT,
    split: ease(range(s, CUT, 4.83)) - ease(range(s, 9.10, 9.45)) + ease(range(s, 9.84, DURATION)),
    home: ease(range(s, 9.84, DURATION))
  };
}

// Names are omitted. Keep the account figures separate from individual clips.
export const CUES = [
  { at: 0, number: proof.since, caption: "Sharing snow since", message: "Skier credited · Filmer credited" },
  { at: 1.1, number: proof.topReelViews, caption: "Views on one pinned reel", message: "Booked a spontaneous March trip to Niseko!" },
  { at: 2.05, number: proof.followers, caption: "Instagram followers" },
  { at: 2.72, number: proof.posts, caption: "Posts shared", message: "New fear unlocked - still laughing" },
  { at: 3.73, number: proof.replyThreads, caption: "Comment threads answered", message: "Still around Niseko this week? Would love to link up for a ski." }
];
