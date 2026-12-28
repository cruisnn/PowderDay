import * as THREE from 'three';
import { clamp, random } from './course.js';

// Distant scenery is painted once, in layers, well beyond the skiable terrain.
export function panorama(scene) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 3200, h = canvas.height = 1440;
  const ctx = canvas.getContext('2d'), rand = random(3041);
  const fill = (paint, x, y, width, height) => {
    ctx.fillStyle = paint;
    ctx.fillRect(x, y, width, height);
  };
  const poly = (color, points) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.lineWidth = .87;
    ctx.stroke();
    ctx.fill();
  };
  const fade = (top, bottom, ...colors) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    fill(g, 0, top, w, bottom - top);
  };
  fade(0, 512, '#297dc1', '#64b9e8', '#a5ddfa', '#ffebcd');
  fade(512, h, '#ffebcd', '#90cbed', '#87bddd');
  const sun = [1175, 262];
  const halo = ctx.createRadialGradient(...sun, 0, ...sun, 490);
  ['#fffffa', '#fff4c6a8', '#fff6dc44', '#fff6da00'].forEach((c, i) =>
    halo.addColorStop([0, .136, .49, 1][i], c));
  fill(halo, 0, 0, w, h);
  ctx.fillStyle = '#fffeea';
  ctx.beginPath();
  ctx.arc(...sun, 54, 0, 2 * Math.PI);
  ctx.fill();

  function mist(x, y, length, depth, opacity) {
    ctx.globalAlpha = opacity;
    const points = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      points.push([x + length * t, y - depth * Math.sin(t * Math.PI) * (.64 + rand() * .36) - t * 12]);
    }
    poly('#fffbee', [...points, [x + .68 * length, y + 2], [x + .26 * length, y + depth * .21]]);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 66; i++) {
    const x = rand() * w;
    if (Math.abs(x - 1400) > 510) mist(x, 136 + rand() * 304, 84 + rand() * 532, 4 + rand() * 27, .46);
  }

  function ridge(y, scale, color, lit, trees) {
    let v = 0;
    const line = [];
    for (let x = 0; x <= w; x += 6) {
      v = .92 * v + (rand() - .5) * 21;
      const offset = 31 * Math.sin(x / 93 + y) + 16 * Math.cos(x / 36)
        + 14 * Math.sin(x / 246) - 124 * Math.min(1, Math.abs(x - 1490) / 990);
      line.push([x, y + scale * (v + offset)]);
    }
    poly(color, [...line, [w, h], [0, h]]);
    for (const [x, z] of line) {
      if (trees) {
        const ht = rand() * 19 * scale;
        poly(color, [[x - 5, z + 9], [x, z - ht], [x + 5, z + 9]]);
      } else if (rand() < .44) {
        poly(lit, [[x, z], [x - 50 * rand(), z + 43], [x - 9, z + 11]]);
      }
    }
  }
  ridge(450, 1.18, '#b1cce5', '#e1eafa', false);
  // Project the radial ravines of a snow volcano into the haze.
  const sides = 115, rows = 22, angles = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides - .5) * Math.PI;
    angles.push([a, Math.sin(16 * a) * .052 + Math.cos(a * 31) * .025 + .079 * rand(), 10 * rand()+ 7 * Math.cos(a*7)]);
  }
  let prev;
  for (let k = 0; k <= rows; k++) {
    const t = k / rows;
    const line = angles.map(([a, fold, notch]) => {
      const rad = 73 + t * 683 * (1 + fold);
      const drift = Math.sin(t*11 + a*7)*12 + Math.sin(t*21 - a*9)*6;
      return [1610 + rad * Math.sin(a) + drift + rand() * 10, 182 + notch * (1 - t)
        + 367 * (1 - (1 - t) ** 1.73) + Math.cos(a) * (12 + t * 52) - 334 * fold * t + 10 * rand()];
    });
    if (prev) for (let i = 0; i < sides; i++) {
      const [a, f] = angles[i];
      const light = -Math.sin(a-.065) * .66 + (angles[i + 1][1] - f) * 4.7
        + rand() * .28 + .16 * Math.cos(a*19+t*8) - .21*t;
      const shade = light > .47 ? '#fff6df' : light > .19 ? '#e9f4ff' : light > -.17 ?
        '#b6dcfa' : light > -.53 ? '#94bdea' : '#6396d3';
      const cliff = k > 1 && rand() + t - light * .48 > 1.198;
      poly(cliff ? '#5384c1' : shade, [prev[i], prev[i + 1], line[i + 1], line[i]]);
      if (cliff) poly(light > -.2 ? '#91b9e4' : '#6b99d3', [prev[i], line[i + 1], line[i]]);
      if (light < .1 && rand() > .7) poly('#c8e3f6', [prev[i], line[i], line[i+1]]);
    }
    prev = line;
  }
  fade(300, 613, '#acdffe00', '#b1dbff77', '#c9e5f7');
  for (let i = 0; i < 21; i++) mist(343 + rand() * 2150, 402 + rand() * 120, 95 + 412 * rand(), 14, .31);
  ridge(574, 1.03, '#8cb8dd', '#afd3eb', false);
  fade(508, 689, '#c3e4ff00', '#d8e7f2');
  ridge(662, 1.39, '#6599c8', '#94bad6', true);
  fade(560, 800, '#accfee00', '#c3e4ff');
  ridge(725, .92, '#5286af', null, true);
  fade(608, 925, '#afdaf900', '#c6ebff');
  const texture = new THREE.CanvasTexture(canvas);
  scene.background = texture;
  texture.colorSpace = THREE.SRGBColorSpace;
  return (aspect, s, side, turn) => {
    const u = Math.min(.99, aspect * h / w);
    texture.repeat.set(u, 1);
    texture.offset.set((1 - u) * .5 + Math.min(.5 * (1 - u), .045 * Math.min(1,aspect)) *
      Math.sin(s / 184 + side * .32) + turn * .019, 0);
  };
}
