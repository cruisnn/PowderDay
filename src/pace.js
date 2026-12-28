// If a device cannot keep up, give it fewer pixels rather than fewer trees.
// If fewer pixels do not help, the limit is elsewhere (a phone in low power mode
// draws 30 frames a second whatever you do), so give the sharpness back. Slower
// than that is a real struggle, so keep going.
export function pacer(least = .45) {
  let sharp = 1, before = 0, tried = 0, floor = 20.5, total = 0;
  const times = [];
  return ms => {
    times.push(ms);
    total += ms;
    if (times.length < 24 && !(times.length >= 8 && total > 1500)) return sharp;
    const middle = times.sort((a, b) => a - b)[times.length >> 1]; // One long stall changes nothing.
    times.length = total = 0;
    if (tried && middle < 36 && middle > tried * .93) { sharp = before; floor = middle * 1.15; tried = 0; }
    else if (middle > floor && sharp > least) { before = sharp; tried = middle; sharp = Math.max(least, sharp * (middle > 45 ? .66 : .85)); }
    else tried = 0;
    return sharp;
  };
}
