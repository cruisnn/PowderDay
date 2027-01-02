// Counts are judged as half turns and whole flips. Bank is in radians.
// The flip window sets when the rider dives or throws back within a flight.
function move(id, label, hint, half, flip, axis, bank, start = 0, end = .94) {
  return { id, label, group:"Air", hint, half, flip, axis, bank, start, end };
}
const shared = [
  move("flat-5", "Flat 5", "Lay out sideways and spot the last half turn.", 3, 0, "flat", 1.44),
  move("mctwist", "McTwist", "Drop the front shoulder early, invert and unwind a backside 540.", 3, 1, "mctwist", -.53, .035, .86),
  move("misty-540", "Misty 540", "Dive forward across the nose, then open to switch.", 3, 1, "misty", .64, .06, .87),
  move("misty-720", "Misty 720", "Wind up, fold into a forward roll and finish the second turn.", 4, 1, "misty", .87, .16, .9),
  move("rodeo-540", "Rodeo 540", "Lead with the back shoulder and reach back through a 540.", 3, -1, "rodeo", .76, .02, .78),
  move("underflip", "Underflip 540", "Start the spin upright, then throw a late backflip underneath it.", 3, -1, "underflip", -.57, .24, .93),
  move("double-cork-1080", "Double Cork 1080", "Two inversions and three full turns.", 6, -2, "cork", .64),
  move("triple-cork-1620", "Triple Cork 1620", "Stay compact through three dips and land switch.", 9, -3, "cork", .54),
  move("triple-2160", "Switch Triple 2160", "Enter switch for six full turns and three inversions.", 12, -3, "cork", .72)
];
export const movesFor = () => shared;
export const moveFor = (_ride, id) => shared.find(m => m.id === id) || shared[0];
