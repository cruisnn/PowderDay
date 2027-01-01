// The trick picker, rider and judges all use the same menu. Turns are
// measured in half-turns of yaw and full flips of pitch, just like a landing.
function move(id, label, group, hint, half, flip = 0, axis = "", hold = "", alt = false, knuckle = false) {
  return { id, label, group, hint, half, flip, axis, hold, alt, knuckle };
}
const shared = [
  move("butter-180", "Butter 180", "Air", "Stylish tweaked half turn. Grab through it and land switch.", 1, 0, "flat", "right", true),
  move("layback-360", "Layback 360", "Air", "Laid-out full turn. Hold the tweak through the apex.", 2, 0, "flat", "down", true),
  move("flatspin-540", "Flatspin 540", "Air", "Off-axis pitch and roll through a turn and a half. Not an upright spin.", 3, 0, "flatspin"),
  move("cork-720", "Cork 720", "Air", "Smooth off-axis cork through two full turns.", 4, -1, "cork"),
  move("misty-900", "Misty 900", "Air", "Forward off-axis flip-spin. Use a full jump.", 5, 1, "misty"),
  move("double-cork-1080", "Double Cork 1080", "Air", "Two inversions and three full turns.", 6, -2, "cork"),
  move("triple-cork-1620", "Triple Cork 1620", "Air", "Three inversions and four and a half turns. Competition tier.", 9, -3, "cork"),
  move("quad-cork-1980", "Quad Cork 1980", "Air", "Four inversions and five and a half turns.", 11, -4, "cork"),
  move("triple-2160", "Switch Triple 2160", "Air", "Six full turns. World-record competition tier.", 12, -3, "cork"),
  move("knuckle-nosebutter-540", "Knuckle Nosebutter 540", "Knuckle", "Roll the knuckle, butter the nose and spin 540 into the landing.", 3, 0, "flat", "up", true, true),
  move("knuckle-miller-flip", "Knuckle Miller Flip", "Knuckle", "Pop off the knuckle into a flip. Tailblock the landing.", 0, -1, "rodeo", "", false, true)
];
export const movesFor = () => shared;
export const moveFor = (_ride, id) => shared.find(m => m.id === id) || shared[0];
export const planted = () => false;
export const knuckleMove = m => !!m?.knuckle;
