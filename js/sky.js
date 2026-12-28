// The dial spends more of its travel at dawn and dusk, where the light turns quickly.
const times = [[0, 1.12], [20, 1.8], [50, 3.3], [70, 3.62], [87, 3.93], [100, 4.3]];
const valid = n => Number.isFinite(n) && n >= 0 && n <= 100;
export function skyHour(sky, natural) {
  if (!sky || !valid(sky.light) || !valid(sky.snow)) return natural;
  const i = times.findIndex(([p], i) => i > 0 && p >= sky.light);
  const [a, from] = times[i - 1], [b, to] = times[i];
  return from + (to - from) * ((sky.light - a) / (b - a));
}

export function weather(E, sky, calm) {
  E.aurora = 0; E.gust = 0;
  if (!sky || !valid(sky.light) || !valid(sky.snow)) return;
  const storm = sky.snow / 100, night = Math.max(0, (sky.light - 80) / 20);
  E.snow = calm ? 0 : storm;
  E.dust = calm ? 0 : E.dust * (1 - storm);
  E.gust = storm * storm;
  E.aurora = night * (1 - storm);
  E.stars = Math.max(E.stars, night) * (1 - storm);
  E.cloudDen = 0; // A fixed sky should never leave the rider inside the lift's dawn cloud.
  E.fogDen = Math.min(E.fogDen, 0.0009) + 0.004 * storm;
  E.zen.lerp(E.hor, storm * 0.84);
  E.sunI *= 1 - 0.94 * storm;
  E.amb *= 1 + storm * 0.22 + night * 0.2;
  E.lamp = Math.max(E.lamp, storm * 0.65);
}
